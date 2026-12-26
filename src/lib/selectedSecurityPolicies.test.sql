-- Read-only assertions for the selected record and storage access rules.
DO $tests$
BEGIN
  ASSERT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='customers'
      AND policyname='Authenticated users can create customers'
      AND cmd='INSERT' AND roles='{authenticated}'::name[]
      AND with_check LIKE '%is_farm_staff()%'
  ), 'customer creation must require farm staff';

  ASSERT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='customer_purchases'
      AND policyname='Authenticated users can create customer purchases'
      AND cmd='INSERT' AND roles='{authenticated}'::name[]
      AND with_check LIKE '%is_farm_staff()%'
  ), 'customer purchase creation must require farm staff';

  ASSERT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='customer_orders'
      AND policyname='Authenticated users can create orders'
      AND cmd='INSERT' AND roles='{authenticated}'::name[]
      AND with_check LIKE '%is_farm_staff()%'
  ), 'customer order creation must require farm staff';

  ASSERT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='task_templates'
      AND policyname='Anyone authenticated can view templates'
      AND cmd='SELECT' AND roles='{authenticated}'::name[]
      AND qual LIKE '%is_farm_staff()%'
  ), 'task template reads must require farm staff';

  ASSERT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='cleaning_schedules'
      AND policyname='Anyone authenticated can view cleaning schedules'
      AND cmd='SELECT' AND roles='{authenticated}'::name[]
      AND qual LIKE '%is_farm_staff()%'
  ), 'cleaning schedule reads must require farm staff';

  ASSERT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='vaccination_schedules'
      AND policyname='Anyone authenticated can view vaccination schedules'
      AND cmd='SELECT' AND roles='{authenticated}'::name[]
      AND qual LIKE '%is_farm_staff()%'
  ), 'vaccination schedule reads must require farm staff';

  ASSERT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='medicines'
      AND policyname='view medicines'
      AND cmd='SELECT' AND roles='{authenticated}'::name[]
      AND qual LIKE '%is_farm_staff()%'
  ), 'medicine reads must require farm staff';

  ASSERT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='feed_inventory'
      AND policyname='Anyone authenticated can view feed inventory'
      AND cmd='SELECT' AND roles='{authenticated}'::name[]
      AND qual LIKE '%is_farm_staff()%'
  ), 'feed inventory reads must require farm staff';

  ASSERT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='vaccination_types'
      AND policyname='Anyone authenticated can view vaccination types'
      AND cmd='SELECT' AND roles='{authenticated}'::name[]
      AND qual LIKE '%is_farm_staff()%'
  ), 'vaccination type reads must require farm staff';

  ASSERT NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='audit_trail'
      AND policyname='System can insert audit entries'
  ), 'clients must not insert arbitrary audit rows';

  ASSERT NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='stock_drift_checks'
      AND policyname='System can insert drift checks'
  ), 'clients must not insert arbitrary stock drift checks';

  ASSERT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND policyname='Authenticated users can upload note images'
      AND cmd='INSERT' AND roles='{authenticated}'::name[]
      AND with_check LIKE '%owner_id%' AND with_check LIKE '%auth.uid()%'
  ), 'note image uploads must be bound to the owner';

  ASSERT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND policyname='Authenticated users can upload evidence photos'
      AND cmd='INSERT' AND roles='{authenticated}'::name[]
      AND with_check LIKE '%owner_id%' AND with_check LIKE '%auth.uid()%'
  ), 'evidence photo uploads must be bound to the owner';
END
$tests$;
