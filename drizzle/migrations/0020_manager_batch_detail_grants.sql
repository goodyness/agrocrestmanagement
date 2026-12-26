-- 0020_manager_batch_detail_grants.sql
-- Adds per-manager batch-detail grants, historical batch reads, and scoped INSERT-only
-- operational record creation for granted batches while preserving manager RLS denials
-- on UPDATE, DELETE, and batch-setting changes.

CREATE TABLE IF NOT EXISTS public.farm_manager_batch_grants (
  manager_id uuid NOT NULL REFERENCES public.farm_managers(profile_id) ON DELETE CASCADE,
  batch_id uuid NOT NULL REFERENCES public.livestock_batches(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  PRIMARY KEY (manager_id, batch_id)
);

GRANT SELECT, INSERT, DELETE ON public.farm_manager_batch_grants TO authenticated;
GRANT ALL ON public.farm_manager_batch_grants TO service_role;
ALTER TABLE public.farm_manager_batch_grants ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_manager_batch_grants_manager
  ON public.farm_manager_batch_grants(manager_id);
CREATE INDEX IF NOT EXISTS idx_manager_batch_grants_batch
  ON public.farm_manager_batch_grants(batch_id);

-- Helper: true iff current user is an active farm_manager (no overdue report)
-- with an explicit grant for _batch_id and the batch is not hidden.
CREATE OR REPLACE FUNCTION public.manager_has_batch_detail_grant(_batch_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _batch_id IS NOT NULL
    AND public.manager_is_active()
    AND NOT public.manager_has_pending_report(auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.farm_manager_batch_grants g
      WHERE g.manager_id = auth.uid()
        AND g.batch_id = _batch_id
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.farm_manager_hidden_batches h
      WHERE h.manager_id = auth.uid()
        AND h.batch_id = _batch_id
    );
$$;

-- Helper: true iff current user is an active farm_manager with at least one batch grant
CREATE OR REPLACE FUNCTION public.manager_has_any_batch_grant()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.manager_is_active()
    AND NOT public.manager_has_pending_report(auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.farm_manager_batch_grants g
      WHERE g.manager_id = auth.uid()
        AND NOT EXISTS (
          SELECT 1
          FROM public.farm_manager_hidden_batches h
          WHERE h.manager_id = auth.uid()
            AND h.batch_id = g.batch_id
        )
    );
$$;

-- Update manager_can_read_record so granted batches include full historical records
-- (before onboarded_at) while non-granted batches keep post-onboarding cutoff.
CREATE OR REPLACE FUNCTION public.manager_can_read_record(_created_at timestamptz, _batch_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
    _batch_id IS NOT NULL
    AND public.manager_has_batch_detail_grant(_batch_id)
  ) OR (
    public.manager_can_read(_created_at)
    AND (
      _batch_id IS NULL
      OR NOT EXISTS (
        SELECT 1
        FROM public.farm_manager_hidden_batches h
        WHERE h.manager_id = auth.uid()
          AND h.batch_id = _batch_id
      )
    )
  );
$$;

REVOKE ALL ON FUNCTION
  public.manager_has_batch_detail_grant(uuid),
  public.manager_has_any_batch_grant(),
  public.manager_can_read_record(timestamptz, uuid)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION
  public.manager_has_batch_detail_grant(uuid),
  public.manager_has_any_batch_grant(),
  public.manager_can_read_record(timestamptz, uuid)
TO authenticated, service_role;

-- Policies for farm_manager_batch_grants
DROP POLICY IF EXISTS admin_manage_batch_grants ON public.farm_manager_batch_grants;
CREATE POLICY admin_manage_batch_grants
  ON public.farm_manager_batch_grants
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS manager_read_own_batch_grants ON public.farm_manager_batch_grants;
CREATE POLICY manager_read_own_batch_grants
  ON public.farm_manager_batch_grants
  FOR SELECT TO authenticated
  USING (manager_id = auth.uid());

DROP POLICY IF EXISTS manager_read_boundary ON public.farm_manager_batch_grants;
CREATE POLICY manager_read_boundary
  ON public.farm_manager_batch_grants
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (NOT public.is_farm_manager() OR manager_id = auth.uid());

DROP POLICY IF EXISTS manager_no_insert ON public.farm_manager_batch_grants;
CREATE POLICY manager_no_insert
  ON public.farm_manager_batch_grants
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (NOT public.is_farm_manager() OR false);

DROP POLICY IF EXISTS manager_no_update ON public.farm_manager_batch_grants;
CREATE POLICY manager_no_update
  ON public.farm_manager_batch_grants
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT public.is_farm_manager() OR false)
  WITH CHECK (NOT public.is_farm_manager() OR false);

DROP POLICY IF EXISTS manager_no_delete ON public.farm_manager_batch_grants;
CREATE POLICY manager_no_delete
  ON public.farm_manager_batch_grants
  AS RESTRICTIVE FOR DELETE TO authenticated
  USING (NOT public.is_farm_manager() OR false);

-- Scoped historical SELECT policies + restrictive boundaries for batch detail tables
DO $$
DECLARE
  tbl text;
BEGIN
  -- 1. livestock_batches: readable when active manager & not hidden (for My Batch & Egg Calculator)
  DROP POLICY IF EXISTS manager_read_granted_batches ON public.livestock_batches;
  CREATE POLICY manager_read_granted_batches
    ON public.livestock_batches
    FOR SELECT TO authenticated
    USING (
      public.manager_has_batch_detail_grant(id)
      OR (
        public.manager_can_read(now())
        AND NOT EXISTS (
          SELECT 1 FROM public.farm_manager_hidden_batches h
          WHERE h.manager_id = auth.uid() AND h.batch_id = livestock_batches.id
        )
      )
    );

  DROP POLICY IF EXISTS manager_read_boundary ON public.livestock_batches;
  CREATE POLICY manager_read_boundary
    ON public.livestock_batches
    AS RESTRICTIVE FOR SELECT TO authenticated
    USING (
      NOT public.is_farm_manager()
      OR public.manager_has_batch_detail_grant(id)
      OR (
        public.manager_can_read(now())
        AND NOT EXISTS (
          SELECT 1 FROM public.farm_manager_hidden_batches h
          WHERE h.manager_id = auth.uid() AND h.batch_id = livestock_batches.id
        )
      )
    );

  -- 2. Batch-scoped detail tables (SELECT when batch_id is granted)
  FOREACH tbl IN ARRAY ARRAY[
    'batch_egg_prices',
    'batch_feed_intake',
    'batch_fcr_records',
    'batch_water_records',
    'batch_sales',
    'batch_documents',
    'batch_projections',
    'batch_closures',
    'batch_availability_events',
    'livestock_care_logs'
  ] LOOP
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = tbl) THEN
      EXECUTE format('DROP POLICY IF EXISTS manager_read_granted_batch_rows ON public.%I', tbl);
      EXECUTE format(
        'CREATE POLICY manager_read_granted_batch_rows ON public.%I FOR SELECT TO authenticated USING (public.manager_has_batch_detail_grant(batch_id))',
        tbl
      );
      EXECUTE format('DROP POLICY IF EXISTS manager_read_boundary ON public.%I', tbl);
      EXECUTE format(
        'CREATE POLICY manager_read_boundary ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated USING (NOT public.is_farm_manager() OR public.manager_has_batch_detail_grant(batch_id))',
        tbl
      );
    END IF;
  END LOOP;

  -- 3. Reference tables needed inside BatchDetailView when manager has any batch grant
  FOREACH tbl IN ARRAY ARRAY[
    'livestock_care_templates',
    'livestock_categories',
    'customers'
  ] LOOP
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = tbl) THEN
      EXECUTE format('DROP POLICY IF EXISTS manager_read_batch_ref ON public.%I', tbl);
      EXECUTE format(
        'CREATE POLICY manager_read_batch_ref ON public.%I FOR SELECT TO authenticated USING (public.manager_has_any_batch_grant())',
        tbl
      );
      EXECUTE format('DROP POLICY IF EXISTS manager_read_boundary ON public.%I', tbl);
      EXECUTE format(
        'CREATE POLICY manager_read_boundary ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated USING (NOT public.is_farm_manager() OR public.manager_has_any_batch_grant())',
        tbl
      );
    END IF;
  END LOOP;

  -- 4. Scoped INSERT-only operational record creation on granted batches
  --    (UPDATE and DELETE remain strictly denied by manager_no_update / manager_no_delete)
  FOREACH tbl IN ARRAY ARRAY[
    'batch_egg_production',
    'batch_feed_intake',
    'batch_fcr_records',
    'batch_water_records',
    'livestock_care_logs',
    'mortality_records',
    'miscellaneous_expenses'
  ] LOOP
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = tbl) THEN
      EXECUTE format('DROP POLICY IF EXISTS manager_insert_granted_batch_rows ON public.%I', tbl);
      EXECUTE format(
        'CREATE POLICY manager_insert_granted_batch_rows ON public.%I FOR INSERT TO authenticated WITH CHECK (public.manager_has_batch_detail_grant(batch_id))',
        tbl
      );
      EXECUTE format('DROP POLICY IF EXISTS manager_no_insert ON public.%I', tbl);
      EXECUTE format(
        'CREATE POLICY manager_no_insert ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT public.is_farm_manager() OR public.manager_has_batch_detail_grant(batch_id))',
        tbl
      );
    END IF;
  END LOOP;

  -- 5. Dedicated INSERT policies for batch_documents enforcing uploaded_by & folder prefix
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'batch_documents') THEN
    DROP POLICY IF EXISTS manager_insert_granted_batch_rows ON public.batch_documents;
    DROP POLICY IF EXISTS manager_insert_granted_batch_documents ON public.batch_documents;
    CREATE POLICY manager_insert_granted_batch_documents
      ON public.batch_documents
      FOR INSERT TO authenticated
      WITH CHECK (
        public.manager_has_batch_detail_grant(batch_id)
        AND uploaded_by = auth.uid()
        AND file_path LIKE (batch_id::text || '/%')
      );

    DROP POLICY IF EXISTS manager_no_insert ON public.batch_documents;
    CREATE POLICY manager_no_insert
      ON public.batch_documents
      AS RESTRICTIVE FOR INSERT TO authenticated
      WITH CHECK (
        NOT public.is_farm_manager()
        OR (
          public.manager_has_batch_detail_grant(batch_id)
          AND uploaded_by = auth.uid()
          AND file_path LIKE (batch_id::text || '/%')
        )
      );
  END IF;
END $$;

-- Ensure on_mortality_update_census trigger runs with SECURITY DEFINER so granted managers
-- can insert mortality_records without direct UPDATE permission on livestock_census.
ALTER FUNCTION public.update_livestock_census() SECURITY DEFINER;
ALTER FUNCTION public.update_livestock_census() SET search_path = public;

-- Allow managers with a batch grant to upload mortality evidence photos (owner-verified)
DROP POLICY IF EXISTS manager_mortality_photos_insert ON storage.objects;
CREATE POLICY manager_mortality_photos_insert
  ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'evidence-photos'
    AND owner_id = (select auth.uid()::text)
    AND public.manager_has_any_batch_grant()
  );

-- Scope batch-documents storage reads & uploads strictly to folders of granted batches
DROP POLICY IF EXISTS manager_batch_documents_select ON storage.objects;
CREATE POLICY manager_batch_documents_select
  ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'batch-documents'
    AND split_part(storage.objects.name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND public.manager_has_batch_detail_grant(split_part(storage.objects.name, '/', 1)::uuid)
  );

DROP POLICY IF EXISTS manager_batch_documents_insert ON storage.objects;
CREATE POLICY manager_batch_documents_insert
  ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'batch-documents'
    AND owner_id = (select auth.uid()::text)
    AND split_part(storage.objects.name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND public.manager_has_batch_detail_grant(split_part(storage.objects.name, '/', 1)::uuid)
  );
