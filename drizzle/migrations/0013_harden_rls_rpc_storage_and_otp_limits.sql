-- 1. Non-throwing role helper functions backed by protected public.user_roles
CREATE OR REPLACE FUNCTION public.has_app_role(_role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role = _role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_app_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_farm_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role IN ('admin', 'worker')
  );
$$;

-- Keep user_roles populated for new signups (only allow admin on initial bootstrap if none exists)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_requested text;
  v_role public.app_role := 'worker';
BEGIN
  v_requested := lower(coalesce(NEW.raw_user_meta_data->>'role', 'worker'));
  IF v_requested = 'admin' AND NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
    v_role := 'admin';
  ELSE
    v_role := 'worker';
  END IF;

  INSERT INTO public.profiles (id, name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.email),
    v_role
  );

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, v_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

-- Sync user_roles when an admin or service_role updates profiles.role (excluding farm_manager accounts)
CREATE OR REPLACE FUNCTION public.sync_user_roles_from_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS NOT DISTINCT FROM OLD.role THEN
    RETURN NEW;
  END IF;

  IF NOT (auth.role() = 'service_role' OR public.is_app_admin()) THEN
    RETURN NEW;
  END IF;

  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = NEW.id AND role = 'farm_manager') THEN
    RETURN NEW;
  END IF;

  IF NEW.role IN ('admin', 'worker', 'partner') THEN
    DELETE FROM public.user_roles WHERE user_id = NEW.id AND role IN ('admin', 'worker', 'partner');
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, NEW.role) ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_user_roles_from_profile ON public.profiles;
CREATE TRIGGER trg_sync_user_roles_from_profile
AFTER UPDATE OF role ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.sync_user_roles_from_profile();

-- 2. Secure public.increment_batch_ages(): service_role or admin only, revoke PUBLIC execute
CREATE OR REPLACE FUNCTION public.increment_batch_ages()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_app_admin() THEN
    RAISE EXCEPTION 'Administrator or system access required';
  END IF;

  UPDATE public.livestock_batches
  SET age_weeks = COALESCE(age_weeks, 0) + 1,
      updated_at = NOW()
  WHERE is_active = true
    AND COALESCE(availability_status, 'available') = 'available';
END;
$$;

REVOKE ALL ON FUNCTION public.increment_batch_ages() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_batch_ages() TO service_role;

-- 3. Prevent partners from inserting or inflating public.batch_sales
DROP POLICY IF EXISTS "Partner inserts own batch sales" ON public.batch_sales;

CREATE OR REPLACE FUNCTION public.enforce_batch_sale_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.quantity IS NULL OR NEW.quantity <= 0 THEN
    RAISE EXCEPTION 'Sale quantity must be positive';
  END IF;
  IF NEW.unit_price IS NULL OR NEW.unit_price <= 0 THEN
    RAISE EXCEPTION 'Sale unit price must be positive';
  END IF;

  NEW.total_amount := ROUND(NEW.quantity * NEW.unit_price, 2);

  IF NEW.payment_status = 'paid' THEN
    NEW.amount_paid := NEW.total_amount;
  ELSE
    NEW.amount_paid := LEAST(GREATEST(COALESCE(NEW.amount_paid, 0), 0), NEW.total_amount);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_batch_sale_integrity ON public.batch_sales;
CREATE TRIGGER trg_enforce_batch_sale_integrity
BEFORE INSERT OR UPDATE ON public.batch_sales
FOR EACH ROW
EXECUTE FUNCTION public.enforce_batch_sale_integrity();

-- Also ensure only farm staff (admin/worker) can insert general sales_records
DROP POLICY IF EXISTS "Authenticated users can create sales records" ON public.sales_records;
CREATE POLICY "Staff can create sales records"
ON public.sales_records
FOR INSERT
TO authenticated
WITH CHECK (public.is_farm_staff() AND auth.uid() = recorded_by);

-- 4. Password reset brute-force protection columns and rate-limit table
ALTER TABLE public.password_reset_tokens
  ADD COLUMN IF NOT EXISTS failed_attempts integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.password_reset_rate_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  action text NOT NULL CHECK (action IN ('request', 'verify_fail')),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.password_reset_rate_limits TO service_role;
REVOKE ALL ON public.password_reset_rate_limits FROM PUBLIC, anon, authenticated;

ALTER TABLE public.password_reset_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_password_reset_rate_limits_lookup
  ON public.password_reset_rate_limits (email, action, created_at DESC);

-- 5. Bind storage.objects market_images_read policy to owner (public images served via signed catalog endpoint)
DROP POLICY IF EXISTS "market_images_read" ON storage.objects;
CREATE POLICY "market_images_read"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'market-products'
  AND owner_id = (SELECT auth.uid()::text)
);

-- 6. Replace all 45 permissive USING (true) SELECT policies with role-scoped predicates

-- Admin-only tables (18)
DROP POLICY IF EXISTS "Anyone authenticated can view admin notes" ON public.admin_notes;
CREATE POLICY "Admins can view admin notes"
ON public.admin_notes FOR SELECT TO authenticated
USING (public.is_app_admin());

DROP POLICY IF EXISTS "Anyone authenticated can view anomaly alerts" ON public.anomaly_alerts;
CREATE POLICY "Admins can view anomaly alerts"
ON public.anomaly_alerts FOR SELECT TO authenticated
USING (public.is_app_admin());

DROP POLICY IF EXISTS "Anyone authenticated can view imbalance alerts" ON public.imbalance_alerts;
CREATE POLICY "Admins can view imbalance alerts"
ON public.imbalance_alerts FOR SELECT TO authenticated
USING (public.is_app_admin());

DROP POLICY IF EXISTS "Anyone authenticated can view low stock alerts" ON public.low_stock_alerts;
CREATE POLICY "Admins can view low stock alerts"
ON public.low_stock_alerts FOR SELECT TO authenticated
USING (public.is_app_admin());

DROP POLICY IF EXISTS "Anyone authenticated can view stock baselines" ON public.stock_baselines;
CREATE POLICY "Admins can view stock baselines"
ON public.stock_baselines FOR SELECT TO authenticated
USING (public.is_app_admin());

DROP POLICY IF EXISTS "Anyone authenticated can view stock adjustments" ON public.stock_adjustments;
CREATE POLICY "Admins can view stock adjustments"
ON public.stock_adjustments FOR SELECT TO authenticated
USING (public.is_app_admin());

DROP POLICY IF EXISTS "Anyone authenticated can view stock reconciliations" ON public.stock_reconciliations;
CREATE POLICY "Admins can view stock reconciliations"
ON public.stock_reconciliations FOR SELECT TO authenticated
USING (public.is_app_admin());

DROP POLICY IF EXISTS "Anyone authenticated can view stock recounts" ON public.stock_recounts;
CREATE POLICY "Admins can view stock recounts"
ON public.stock_recounts FOR SELECT TO authenticated
USING (public.is_app_admin());

DROP POLICY IF EXISTS "view POs" ON public.purchase_orders;
CREATE POLICY "Admins can view POs"
ON public.purchase_orders FOR SELECT TO authenticated
USING (public.is_app_admin());

DROP POLICY IF EXISTS "view PO items" ON public.purchase_order_items;
CREATE POLICY "Admins can view PO items"
ON public.purchase_order_items FOR SELECT TO authenticated
USING (public.is_app_admin());

DROP POLICY IF EXISTS "Anyone authenticated can view suppliers" ON public.suppliers;
CREATE POLICY "Admins can view suppliers"
ON public.suppliers FOR SELECT TO authenticated
USING (public.is_app_admin());

DROP POLICY IF EXISTS "Anyone authenticated can view supplier pricing" ON public.supplier_pricing_history;
CREATE POLICY "Admins can view supplier pricing"
ON public.supplier_pricing_history FOR SELECT TO authenticated
USING (public.is_app_admin());

DROP POLICY IF EXISTS "Anyone authenticated can view feed purchases" ON public.feed_purchases;
CREATE POLICY "Admins can view feed purchases"
ON public.feed_purchases FOR SELECT TO authenticated
USING (public.is_app_admin());

DROP POLICY IF EXISTS "Anyone authenticated can view clinic admissions" ON public.clinic_admissions;
CREATE POLICY "Admins can view clinic admissions"
ON public.clinic_admissions FOR SELECT TO authenticated
USING (public.is_app_admin());

DROP POLICY IF EXISTS "Anyone authenticated can view clinic observations" ON public.clinic_observations;
CREATE POLICY "Admins can view clinic observations"
ON public.clinic_observations FOR SELECT TO authenticated
USING (public.is_app_admin());

DROP POLICY IF EXISTS "Anyone authenticated can view clinic treatments" ON public.clinic_treatments;
CREATE POLICY "Admins can view clinic treatments"
ON public.clinic_treatments FOR SELECT TO authenticated
USING (public.is_app_admin());

DROP POLICY IF EXISTS "Anyone authenticated can view vet logs" ON public.vet_visit_logs;
CREATE POLICY "Admins can view vet logs"
ON public.vet_visit_logs FOR SELECT TO authenticated
USING (public.is_app_admin());

-- User-scoped + admin tables (3)
DROP POLICY IF EXISTS "Users can view all profiles" ON public.profiles;
CREATE POLICY "Users view own profile or admins view all"
ON public.profiles FOR SELECT TO authenticated
USING (auth.uid() = id OR public.is_app_admin());

DROP POLICY IF EXISTS "Anyone authenticated can view activity logs" ON public.activity_logs;
CREATE POLICY "Admins view all activity logs and users view own"
ON public.activity_logs FOR SELECT TO authenticated
USING (public.is_app_admin() OR auth.uid() = user_id);

DROP POLICY IF EXISTS "Anyone authenticated can view checklists" ON public.daily_task_checklists;
CREATE POLICY "Workers view own checklists and admins view all"
ON public.daily_task_checklists FOR SELECT TO authenticated
USING (public.is_app_admin() OR auth.uid() = worker_id);

-- Multi-role branch lookup (1)
DROP POLICY IF EXISTS "Anyone authenticated can view branches" ON public.branches;
CREATE POLICY "Authorized roles can view branches"
ON public.branches FOR SELECT TO authenticated
USING (
  public.is_farm_staff()
  OR public.has_app_role('partner')
  OR public.manager_can_read(now())
);

-- Farm staff operational tables (12)
DROP POLICY IF EXISTS "Anyone authenticated can view bank accounts" ON public.bank_accounts;
CREATE POLICY "Staff can view bank accounts"
ON public.bank_accounts FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Anyone authenticated can view cleaning records" ON public.cleaning_records;
CREATE POLICY "Staff can view cleaning records"
ON public.cleaning_records FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Authenticated can view biosecurity" ON public.biosecurity_checks;
CREATE POLICY "Staff can view biosecurity"
ON public.biosecurity_checks FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Authenticated can view maintenance logs" ON public.maintenance_logs;
CREATE POLICY "Staff can view maintenance logs"
ON public.maintenance_logs FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "view supplies" ON public.supplies;
CREATE POLICY "Staff can view supplies"
ON public.supplies FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "view sup moves" ON public.supply_movements;
CREATE POLICY "Staff can view supply movements"
ON public.supply_movements FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "view med moves" ON public.medicine_movements;
CREATE POLICY "Staff can view medicine movements"
ON public.medicine_movements FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Anyone authenticated can view egg grading" ON public.egg_grading_records;
CREATE POLICY "Staff can view egg grading"
ON public.egg_grading_records FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Anyone authenticated can view livestock census" ON public.livestock_census;
CREATE POLICY "Staff can view livestock census"
ON public.livestock_census FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Anyone authenticated can view customers" ON public.customers;
CREATE POLICY "Staff can view customers"
ON public.customers FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Anyone authenticated can view customer orders" ON public.customer_orders;
CREATE POLICY "Staff can view customer orders"
ON public.customer_orders FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Anyone authenticated can view customer purchases" ON public.customer_purchases;
CREATE POLICY "Staff can view customer purchases"
ON public.customer_purchases FOR SELECT TO authenticated
USING (public.is_farm_staff());

-- Batch-scoped & multi-role operational tables (11)
DROP POLICY IF EXISTS "Anyone authenticated can view batches" ON public.livestock_batches;
CREATE POLICY "Staff can view batches"
ON public.livestock_batches FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Anyone authenticated can view care logs" ON public.livestock_care_logs;
CREATE POLICY "Staff can view care logs"
ON public.livestock_care_logs FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Anyone authenticated can view mortality records" ON public.mortality_records;
CREATE POLICY "Staff can view mortality records"
ON public.mortality_records FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "manager_read_mortality" ON public.mortality_records;
CREATE POLICY "manager_read_mortality"
ON public.mortality_records FOR SELECT TO authenticated
USING (public.manager_can_read_record(created_at, batch_id));

DROP POLICY IF EXISTS "Anyone authenticated can view daily production" ON public.daily_production;
CREATE POLICY "Staff can view daily production"
ON public.daily_production FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Anyone authenticated can view sales records" ON public.sales_records;
CREATE POLICY "Staff can view sales records"
ON public.sales_records FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Anyone authenticated can view expenses" ON public.miscellaneous_expenses;
CREATE POLICY "Staff can view expenses"
ON public.miscellaneous_expenses FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Partners view linked expenses" ON public.miscellaneous_expenses;
CREATE POLICY "Partners view linked expenses"
ON public.miscellaneous_expenses FOR SELECT TO authenticated
USING (batch_id IS NOT NULL AND public.partner_has_batch(batch_id));

DROP POLICY IF EXISTS "Anyone authenticated can view feed consumption" ON public.feed_consumption;
CREATE POLICY "Staff can view feed consumption"
ON public.feed_consumption FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Anyone authenticated can view vaccination records" ON public.vaccination_records;
CREATE POLICY "Staff can view vaccination records"
ON public.vaccination_records FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Authenticated can view batch egg production" ON public.batch_egg_production;
CREATE POLICY "Staff can view batch egg production"
ON public.batch_egg_production FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Authenticated can view FCR records" ON public.batch_fcr_records;
CREATE POLICY "Staff can view FCR records"
ON public.batch_fcr_records FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Authenticated can view batch feed intake" ON public.batch_feed_intake;
CREATE POLICY "Staff can view batch feed intake"
ON public.batch_feed_intake FOR SELECT TO authenticated
USING (public.is_farm_staff());

DROP POLICY IF EXISTS "Authenticated can view batch recipes" ON public.batch_feed_recipes;
CREATE POLICY "Staff can view batch recipes"
ON public.batch_feed_recipes FOR SELECT TO authenticated
USING (public.is_farm_staff());