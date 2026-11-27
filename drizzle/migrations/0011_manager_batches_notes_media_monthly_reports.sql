ALTER TABLE public.farm_managers
  ADD COLUMN IF NOT EXISTS pause_reason text,
  ADD COLUMN IF NOT EXISTS paused_at timestamptz,
  ADD COLUMN IF NOT EXISTS auto_paused_for_month text,
  ADD COLUMN IF NOT EXISTS resumed_at timestamptz;

ALTER TABLE public.manager_notes
  ADD COLUMN IF NOT EXISTS image_paths text[] NOT NULL DEFAULT '{}'::text[];

CREATE TABLE public.farm_manager_hidden_batches (
  manager_id uuid NOT NULL REFERENCES public.farm_managers(profile_id) ON DELETE CASCADE,
  batch_id uuid NOT NULL REFERENCES public.livestock_batches(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  PRIMARY KEY (manager_id, batch_id)
);

GRANT SELECT, INSERT, DELETE ON public.farm_manager_hidden_batches TO authenticated;
GRANT ALL ON public.farm_manager_hidden_batches TO service_role;
ALTER TABLE public.farm_manager_hidden_batches ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.farm_manager_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manager_id uuid NOT NULL REFERENCES public.farm_managers(profile_id) ON DELETE CASCADE,
  report_month text NOT NULL CHECK (report_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  summary text NOT NULL DEFAULT '',
  image_paths text[] NOT NULL DEFAULT '{}'::text[],
  voice_note_path text,
  voice_note_duration_seconds integer,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (manager_id, report_month)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.farm_manager_reports TO authenticated;
GRANT ALL ON public.farm_manager_reports TO service_role;
ALTER TABLE public.farm_manager_reports ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_farm_manager_reports_updated
  BEFORE UPDATE ON public.farm_manager_reports
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.farm_manager_report_reminders (
  manager_id uuid NOT NULL REFERENCES public.farm_managers(profile_id) ON DELETE CASCADE,
  report_month text NOT NULL CHECK (report_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  reminder_sent_at timestamptz,
  auto_paused_at timestamptz,
  admin_notified_at timestamptz,
  PRIMARY KEY (manager_id, report_month)
);

GRANT SELECT ON public.farm_manager_report_reminders TO authenticated;
GRANT ALL ON public.farm_manager_report_reminders TO service_role;
ALTER TABLE public.farm_manager_report_reminders ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.manager_is_active()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.farm_managers m
    JOIN public.user_roles r
      ON r.user_id = m.profile_id AND r.role = 'farm_manager'
    WHERE m.profile_id = auth.uid()
      AND m.active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.manager_required_report_month(
  _onboarded_at timestamptz,
  _now timestamptz DEFAULT now()
)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today timestamp;
  v_is_last_day boolean;
  v_prev_last_day timestamp;
  v_window_start timestamptz;
BEGIN
  IF _onboarded_at IS NULL THEN
    RETURN NULL;
  END IF;

  v_today := date_trunc('day', _now AT TIME ZONE 'UTC');
  v_is_last_day := date_trunc('month', v_today + interval '1 day') > date_trunc('month', v_today);

  IF v_is_last_day THEN
    v_window_start := v_today AT TIME ZONE 'UTC';
    IF _onboarded_at < v_window_start THEN
      RETURN to_char(v_today, 'YYYY-MM');
    END IF;
    RETURN NULL;
  END IF;

  v_prev_last_day := date_trunc('month', v_today) - interval '1 day';
  v_window_start := v_prev_last_day AT TIME ZONE 'UTC';
  IF _onboarded_at < v_window_start THEN
    RETURN to_char(v_prev_last_day, 'YYYY-MM');
  END IF;

  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.manager_has_pending_report(_manager_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_onboarded timestamptz;
  v_due text;
BEGIN
  SELECT onboarded_at INTO v_onboarded
  FROM public.farm_managers
  WHERE profile_id = _manager_id;

  IF v_onboarded IS NULL THEN
    RETURN false;
  END IF;

  v_due := public.manager_required_report_month(v_onboarded, now());
  IF v_due IS NULL THEN
    RETURN false;
  END IF;

  RETURN NOT EXISTS (
    SELECT 1
    FROM public.farm_manager_reports r
    WHERE r.manager_id = _manager_id
      AND r.report_month = v_due
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.manager_can_read(_created_at timestamptz)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.farm_managers m
    JOIN public.user_roles r
      ON r.user_id = m.profile_id AND r.role = 'farm_manager'
    WHERE m.profile_id = auth.uid()
      AND m.active = true
      AND _created_at >= m.onboarded_at
      AND NOT public.manager_has_pending_report(m.profile_id)
  );
$$;

CREATE OR REPLACE FUNCTION public.manager_can_read_record(_created_at timestamptz, _batch_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.manager_can_read(_created_at)
    AND (
      _batch_id IS NULL
      OR NOT EXISTS (
        SELECT 1
        FROM public.farm_manager_hidden_batches h
        WHERE h.manager_id = auth.uid()
          AND h.batch_id = _batch_id
      )
    );
$$;

CREATE OR REPLACE FUNCTION public.manager_can_read_sale(_created_at timestamptz, _batch_id uuid, _sale_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.manager_can_read_record(_created_at, _batch_id)
    AND NOT EXISTS (
      SELECT 1
      FROM public.batch_sales bs
      JOIN public.farm_manager_hidden_batches h
        ON h.batch_id = bs.batch_id
      WHERE bs.sales_record_id = _sale_id
        AND h.manager_id = auth.uid()
    );
$$;

REVOKE ALL ON FUNCTION
  public.manager_is_active(),
  public.manager_required_report_month(timestamptz, timestamptz),
  public.manager_has_pending_report(uuid),
  public.manager_can_read(timestamptz),
  public.manager_can_read_record(timestamptz, uuid),
  public.manager_can_read_sale(timestamptz, uuid, uuid)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION
  public.manager_is_active(),
  public.manager_required_report_month(timestamptz, timestamptz),
  public.manager_has_pending_report(uuid),
  public.manager_can_read(timestamptz),
  public.manager_can_read_record(timestamptz, uuid),
  public.manager_can_read_sale(timestamptz, uuid, uuid)
TO authenticated, service_role;

-- Policies for farm_manager_hidden_batches
CREATE POLICY admin_manage_hidden_batches
  ON public.farm_manager_hidden_batches
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY manager_read_own_hidden_batches
  ON public.farm_manager_hidden_batches
  FOR SELECT TO authenticated
  USING (manager_id = auth.uid());

CREATE POLICY manager_read_boundary
  ON public.farm_manager_hidden_batches
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (NOT public.is_farm_manager() OR manager_id = auth.uid());

CREATE POLICY manager_no_insert
  ON public.farm_manager_hidden_batches
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (NOT public.is_farm_manager() OR false);

CREATE POLICY manager_no_update
  ON public.farm_manager_hidden_batches
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT public.is_farm_manager() OR false)
  WITH CHECK (NOT public.is_farm_manager() OR false);

CREATE POLICY manager_no_delete
  ON public.farm_manager_hidden_batches
  AS RESTRICTIVE FOR DELETE TO authenticated
  USING (NOT public.is_farm_manager() OR false);

-- Policies for farm_manager_reports
CREATE POLICY admin_read_manager_reports
  ON public.farm_manager_reports
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY manager_own_reports_select
  ON public.farm_manager_reports
  FOR SELECT TO authenticated
  USING (manager_id = auth.uid() AND public.manager_is_active());

CREATE POLICY manager_own_reports_insert
  ON public.farm_manager_reports
  FOR INSERT TO authenticated
  WITH CHECK (manager_id = auth.uid() AND public.manager_is_active());

CREATE POLICY manager_own_reports_update
  ON public.farm_manager_reports
  FOR UPDATE TO authenticated
  USING (manager_id = auth.uid() AND public.manager_is_active())
  WITH CHECK (manager_id = auth.uid() AND public.manager_is_active());

CREATE POLICY manager_read_boundary
  ON public.farm_manager_reports
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (NOT public.is_farm_manager() OR (manager_id = auth.uid() AND public.manager_is_active()));

CREATE POLICY manager_no_insert
  ON public.farm_manager_reports
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (NOT public.is_farm_manager() OR (manager_id = auth.uid() AND public.manager_is_active()));

CREATE POLICY manager_no_update
  ON public.farm_manager_reports
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT public.is_farm_manager() OR (manager_id = auth.uid() AND public.manager_is_active()))
  WITH CHECK (NOT public.is_farm_manager() OR (manager_id = auth.uid() AND public.manager_is_active()));

CREATE POLICY manager_no_delete
  ON public.farm_manager_reports
  AS RESTRICTIVE FOR DELETE TO authenticated
  USING (NOT public.is_farm_manager() OR false);

-- Policies for farm_manager_report_reminders
CREATE POLICY admin_read_report_reminders
  ON public.farm_manager_report_reminders
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY manager_read_boundary
  ON public.farm_manager_report_reminders
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (NOT public.is_farm_manager() OR false);

CREATE POLICY manager_no_insert
  ON public.farm_manager_report_reminders
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (NOT public.is_farm_manager() OR false);

CREATE POLICY manager_no_update
  ON public.farm_manager_report_reminders
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT public.is_farm_manager() OR false)
  WITH CHECK (NOT public.is_farm_manager() OR false);

CREATE POLICY manager_no_delete
  ON public.farm_manager_report_reminders
  AS RESTRICTIVE FOR DELETE TO authenticated
  USING (NOT public.is_farm_manager() OR false);

-- Update operational table policies to enforce per-manager hidden batches
ALTER POLICY manager_read_eggs ON public.daily_production
  USING (public.manager_can_read_record(created_at, batch_id));
ALTER POLICY manager_read_boundary ON public.daily_production
  USING (NOT public.is_farm_manager() OR public.manager_can_read_record(created_at, batch_id));

ALTER POLICY manager_read_batch_eggs ON public.batch_egg_production
  USING (public.manager_can_read_record(created_at, batch_id));
ALTER POLICY manager_read_boundary ON public.batch_egg_production
  USING (NOT public.is_farm_manager() OR public.manager_can_read_record(created_at, batch_id));

ALTER POLICY manager_read_expenses ON public.miscellaneous_expenses
  USING (public.manager_can_read_record(created_at, batch_id));
ALTER POLICY manager_read_boundary ON public.miscellaneous_expenses
  USING (NOT public.is_farm_manager() OR public.manager_can_read_record(created_at, batch_id));

ALTER POLICY manager_read_boundary ON public.mortality_records
  USING (NOT public.is_farm_manager() OR public.manager_can_read_record(created_at, batch_id));

ALTER POLICY manager_read_sales ON public.sales_records
  USING (public.manager_can_read_sale(created_at, batch_id, id));
ALTER POLICY manager_read_boundary ON public.sales_records
  USING (NOT public.is_farm_manager() OR public.manager_can_read_sale(created_at, batch_id, id));

-- Private storage policies for manager-media bucket
CREATE POLICY manager_media_insert
  ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'manager-media'
    AND public.manager_is_active()
    AND split_part(storage.objects.name, '/', 1) IN ('notes', 'reports')
    AND split_part(storage.objects.name, '/', 2) = auth.uid()::text
  );

CREATE POLICY manager_media_select
  ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'manager-media'
    AND (
      (
        split_part(storage.objects.name, '/', 1) = 'notes'
        AND split_part(storage.objects.name, '/', 2) = auth.uid()::text
        AND public.manager_can_read(now())
      )
      OR (
        split_part(storage.objects.name, '/', 1) = 'reports'
        AND (
          public.is_admin()
          OR (split_part(storage.objects.name, '/', 2) = auth.uid()::text AND public.manager_is_active())
        )
      )
    )
  );

CREATE POLICY manager_media_delete
  ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'manager-media'
    AND split_part(storage.objects.name, '/', 1) = 'notes'
    AND split_part(storage.objects.name, '/', 2) = auth.uid()::text
    AND public.manager_can_read(now())
  );

CREATE INDEX idx_manager_hidden_batches_manager ON public.farm_manager_hidden_batches(manager_id);
CREATE INDEX idx_manager_reports_manager_month ON public.farm_manager_reports(manager_id, report_month);