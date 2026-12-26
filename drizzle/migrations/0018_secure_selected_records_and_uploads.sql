-- Customer records: only farm staff may create them.
DROP POLICY IF EXISTS "Authenticated users can create customers" ON public.customers;
CREATE POLICY "Authenticated users can create customers"
ON public.customers FOR INSERT TO authenticated
WITH CHECK (public.is_farm_staff());

DROP POLICY IF EXISTS "Authenticated users can create customer purchases" ON public.customer_purchases;
CREATE POLICY "Authenticated users can create customer purchases"
ON public.customer_purchases FOR INSERT TO authenticated
WITH CHECK (public.is_farm_staff());

DROP POLICY IF EXISTS "Authenticated users can create orders" ON public.customer_orders;
CREATE POLICY "Authenticated users can create orders"
ON public.customer_orders FOR INSERT TO authenticated
WITH CHECK (public.is_farm_staff());

-- Operational reference and schedule reads are limited to farm staff.
DROP POLICY IF EXISTS "Anyone authenticated can view templates" ON public.task_templates;
CREATE POLICY "Anyone authenticated can view templates"
ON public.task_templates FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Anyone authenticated can view cleaning schedules" ON public.cleaning_schedules;
CREATE POLICY "Anyone authenticated can view cleaning schedules"
ON public.cleaning_schedules FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Anyone authenticated can view vaccination schedules" ON public.vaccination_schedules;
CREATE POLICY "Anyone authenticated can view vaccination schedules"
ON public.vaccination_schedules FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "view medicines" ON public.medicines;
CREATE POLICY "view medicines"
ON public.medicines FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Anyone authenticated can view feed inventory" ON public.feed_inventory;
CREATE POLICY "Anyone authenticated can view feed inventory"
ON public.feed_inventory FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Anyone authenticated can view vaccination types" ON public.vaccination_types;
CREATE POLICY "Anyone authenticated can view vaccination types"
ON public.vaccination_types FOR SELECT TO authenticated
USING (public.is_farm_staff());

-- Audit rows are written by protected triggers; drift checks are written by the service role.
DROP POLICY IF EXISTS "System can insert audit entries" ON public.audit_trail;
DROP POLICY IF EXISTS "System can insert drift checks" ON public.stock_drift_checks;

-- Storage sets owner_id from the caller's verified session.
DROP POLICY IF EXISTS "Authenticated users can upload note images" ON storage.objects;
CREATE POLICY "Authenticated users can upload note images"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'note-images'
  AND owner_id = (select auth.uid()::text)
);

DROP POLICY IF EXISTS "Authenticated users can upload evidence photos" ON storage.objects;
CREATE POLICY "Authenticated users can upload evidence photos"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'evidence-photos'
  AND owner_id = (select auth.uid()::text)
);
