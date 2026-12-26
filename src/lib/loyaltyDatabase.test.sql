-- Database integration tests: run through the privileged migration runner.
-- Each fixture and all changes are rolled back by the final subtransaction exception.
DO $tests$
DECLARE
 admin_id uuid; partner_user uuid; manager_user uuid; partner_id uuid;
 customer uuid; second_customer uuid; account uuid; batch uuid; gift uuid;
 result jsonb; n integer; rejected boolean; today date := (now() AT TIME ZONE 'Africa/Lagos')::date;
BEGIN
 BEGIN
 SELECT user_id INTO admin_id FROM public.user_roles WHERE role='admin' LIMIT 1;
 IF admin_id IS NULL THEN RAISE EXCEPTION 'An existing admin is required for rewards integration tests'; END IF;
 PERFORM set_config('request.jwt.claim.sub',admin_id::text,true);
 PERFORM set_config('request.jwt.claim.role','authenticated',true);
 UPDATE public.loyalty_settings SET is_active=true,max_gap_days=5,warning_days_before=1,max_stamps_per_day=2;
 ASSERT (SELECT count(*)=8 FROM pg_class c JOIN pg_namespace ns ON ns.oid=c.relnamespace WHERE ns.nspname='public' AND c.relname LIKE 'loyalty_%' AND c.relkind='r' AND c.relrowsecurity), 'all eight tables require RLS';
 ASSERT NOT has_table_privilege('anon','public.loyalty_accounts','SELECT'), 'anonymous customer lookup must be denied';
 ASSERT NOT has_table_privilege('authenticated','public.loyalty_auth_rate_limits','SELECT'), 'rate limits are service-only';
 ASSERT NOT has_function_privilege('anon','public.loyalty_can_record_sale()','EXECUTE'), 'anonymous RPC execution must be denied';
 ASSERT NOT has_table_privilege('authenticated','public.loyalty_stamps','UPDATE'), 'stamps have no client update grant';
 ASSERT NOT has_table_privilege('authenticated','public.loyalty_audit_logs','DELETE'), 'audit has no client delete grant';
 INSERT INTO public.customers(name,phone) VALUES('Rewards rollback fixture','08000000000') RETURNING id INTO customer;
 INSERT INTO public.customers(name) VALUES('Rewards contactless rollback fixture') RETURNING id INTO second_customer;
 rejected:=false;
 BEGIN
 PERFORM public.loyalty_record_sale_and_stamp(second_customer,'Eggs','eggs',1,'crate',5000);
 EXCEPTION WHEN raise_exception THEN rejected:=true; END;
 ASSERT rejected, 'phone or email is required';
 rejected:=false;
 BEGIN
 PERFORM public.loyalty_record_sale_and_stamp(customer,'Eggs','eggs',0,'crate',5000);
 EXCEPTION WHEN raise_exception THEN rejected:=true; END;
 ASSERT rejected, 'quantity must be greater than zero';
 rejected:=false;
 BEGIN
 PERFORM public.loyalty_record_sale_and_stamp(customer,'Eggs','eggs',1,'crate',0);
 EXCEPTION WHEN raise_exception THEN rejected:=true; END;
 ASSERT rejected, 'price must be greater than zero';
 result:=public.loyalty_record_sale_and_stamp(customer,'Eggs','eggs',1.5,'crate',4900);
 ASSERT (result->>'stamp_awarded')::boolean AND (result->>'new_count')::integer=1, 'first purchase earns one stamp';
 ASSERT (SELECT total_amount=7350 AND amount_paid=7350 AND recorded_by=admin_id FROM public.sales_records WHERE id=(result->>'sale_id')::uuid), 'canonical paid amount must equal 1.5 times 4900';
 SELECT id INTO account FROM public.loyalty_accounts WHERE customer_id=customer;
 ASSERT (SELECT length(qr_token)=32 AND qr_token<>customer::text FROM public.loyalty_accounts WHERE id=account), 'QR uses opaque random token';
 result:=public.loyalty_record_sale_and_stamp(customer,'Eggs','eggs',1,'crate',5000,'unpaid',0);
 ASSERT (result->>'new_count')::integer=2 AND (result->>'stamp_awarded')::boolean, 'second purchase earns second stamp';
 ASSERT (SELECT amount_paid=0 AND total_amount=5000 FROM public.sales_records WHERE id=(result->>'sale_id')::uuid), 'unpaid sales remain unpaid';
 result:=public.loyalty_record_sale_and_stamp(customer,'Eggs','eggs',1,'crate',5000);
 ASSERT NOT (result->>'stamp_awarded')::boolean AND (result->>'daily_limit_reached')::boolean AND (result->>'new_count')::integer=2, 'third purchase saves sale but earns no stamp';
 ASSERT (SELECT count(*)=3 FROM public.sales_records WHERE customer_id=customer), 'daily cap must not discard the sale';
 UPDATE public.customers SET credit_limit=5000 WHERE id=customer;
 rejected:=false;
 BEGIN
 PERFORM public.loyalty_record_sale_and_stamp(customer,'Eggs','eggs',1,'crate',5000,'unpaid',0);
 EXCEPTION WHEN raise_exception THEN rejected:=true; END;
 ASSERT rejected, 'canonical customer credit limit must still apply';
 ASSERT (SELECT count(*)=3 FROM public.sales_records WHERE customer_id=customer), 'credit rejection must roll back sale';
 UPDATE public.customers SET credit_limit=NULL WHERE id=customer;
 UPDATE public.loyalty_settings SET max_stamps_per_day=50;
 UPDATE public.loyalty_accounts SET current_count=9,last_purchase_date=today-5 WHERE id=account;
 result:=public.loyalty_record_sale_and_stamp(customer,'Eggs','eggs',1,'crate',5000);
 ASSERT (result->>'cycle_number')::integer=1 AND (result->>'new_count')::integer=10, 'a five-day gap keeps the cycle and unlocks the tenth stamp';
 ASSERT jsonb_array_length(result->'newly_unlocked_rewards')=1, 'milestone 10 unlocks one gift';
 SELECT id INTO gift FROM public.loyalty_rewards WHERE account_id=account AND target_count=10;
 result:=public.loyalty_record_sale_and_stamp(customer,'Eggs','eggs',1,'crate',5000);
 ASSERT jsonb_array_length(result->'newly_unlocked_rewards')=0, 'same milestone cannot unlock twice';
 result:=public.loyalty_redeem_reward(gift);
 ASSERT result->>'status'='delivered', 'redemption records delivery';
 rejected:=false;
 BEGIN PERFORM public.loyalty_redeem_reward(gift); EXCEPTION WHEN raise_exception THEN rejected:=true; END;
 ASSERT rejected, 'duplicate redemption must fail';
 UPDATE public.loyalty_accounts SET last_purchase_date=today-6 WHERE id=account;
 result:=public.loyalty_restore_streak(account,'Rollback test restoration');
 ASSERT (result->>'current_count')::integer=11 AND (result->>'cycle_number')::integer=1, 'admin restoration preserves broken count and cycle';
 UPDATE public.loyalty_accounts SET last_purchase_date=today-6 WHERE id=account;
 result:=public.loyalty_record_sale_and_stamp(customer,'Eggs','eggs',1,'crate',5000);
 ASSERT (result->>'new_count')::integer=1 AND (result->>'cycle_number')::integer=2, 'six-day gap starts a new cycle';
 result:=public.loyalty_reset_cycle(account,'Rollback test reset');
 ASSERT (result->>'new_count') IS NULL AND (result->>'current_count')::integer=0 AND (result->>'cycle_number')::integer=3, 'admin reset clears count and increments cycle';
 ASSERT (SELECT count(*)>=4 FROM public.loyalty_audit_logs WHERE account_id=account), 'delivery, break, restore and reset are audited';
 UPDATE public.loyalty_settings SET is_active=false;
 result:=public.loyalty_record_sale_and_stamp(customer,'Eggs','eggs',1,'crate',5000);
 ASSERT NOT (result->>'stamp_awarded')::boolean AND NOT (result->>'daily_limit_reached')::boolean, 'inactive programme records sale without stamps';
 UPDATE public.loyalty_settings SET is_active=true;
 INSERT INTO public.livestock_batches(species,species_type,quantity,current_quantity,registered_by) VALUES('Chicken','Layer',10,10,admin_id) RETURNING id INTO batch;
 result:=public.loyalty_record_sale_and_stamp(customer,'Eggs','eggs',2,'crate',5000,'paid',0,batch);
 ASSERT (SELECT count(*)=1 FROM public.batch_sales WHERE sales_record_id=(result->>'sale_id')::uuid AND total_amount=10000 AND customer_id=customer AND batch_id=batch), 'batch sale must sync exactly once with canonical sale';
 SELECT p.id,p.profile_id INTO partner_id,partner_user FROM public.partners p JOIN public.user_roles r ON r.user_id=p.profile_id AND r.role='partner' LIMIT 1;
 IF partner_user IS NOT NULL THEN
 INSERT INTO public.loyalty_staff_permissions(user_id,can_record_sales,can_redeem_rewards) VALUES(partner_user,true,true) ON CONFLICT(user_id) DO UPDATE SET can_record_sales=true,can_redeem_rewards=true;
 PERFORM set_config('request.jwt.claim.sub',partner_user::text,true);
 rejected:=false;
 BEGIN PERFORM public.loyalty_record_sale_and_stamp(customer,'Eggs','eggs',1,'crate',5000,'paid',0,batch); EXCEPTION WHEN insufficient_privilege THEN rejected:=true; END;
 ASSERT rejected, 'delegated partner cannot record for unassigned batch';
 ASSERT NOT public.loyalty_can_view_account(account), 'partner cannot view mixed or unassigned customer history';
 PERFORM set_config('request.jwt.claim.sub',admin_id::text,true);
 INSERT INTO public.partner_batches(partner_id,batch_id) VALUES(partner_id,batch);
 UPDATE public.customers SET phone='08000000001' WHERE id=second_customer;
 PERFORM set_config('request.jwt.claim.sub',partner_user::text,true);
 result:=public.loyalty_record_sale_and_stamp(second_customer,'Eggs','eggs',1,'crate',5000,'paid',0,batch);
 ASSERT (result->>'stamp_awarded')::boolean, 'delegated partner can record for assigned batch';
 ASSERT public.loyalty_can_view_account((SELECT id FROM public.loyalty_accounts WHERE customer_id=second_customer)), 'partner can read exclusively assigned history';
 rejected:=false;
 BEGIN PERFORM public.loyalty_reset_cycle(account); EXCEPTION WHEN insufficient_privilege THEN rejected:=true; END;
 ASSERT rejected, 'partner cannot reset streaks';
 END IF;
 PERFORM set_config('request.jwt.claim.sub',admin_id::text,true);
 SELECT profile_id INTO manager_user FROM public.farm_managers LIMIT 1;
 IF manager_user IS NOT NULL THEN
 INSERT INTO public.loyalty_staff_permissions(user_id,can_record_sales) VALUES(manager_user,true) ON CONFLICT(user_id) DO UPDATE SET can_record_sales=true;
 UPDATE public.farm_managers SET active=false WHERE profile_id=manager_user;
 PERFORM set_config('request.jwt.claim.sub',manager_user::text,true);
 ASSERT NOT public.loyalty_can_record_sale(), 'paused manager cannot use delegated permission';
 END IF;
 PERFORM set_config('request.jwt.claim.sub','',true);
 rejected:=false;
 BEGIN PERFORM public.loyalty_record_sale_and_stamp(customer,'Eggs','eggs',1,'crate',5000); EXCEPTION WHEN insufficient_privilege THEN rejected:=true; END;
 ASSERT rejected, 'missing authenticated actor cannot record sales';
 PERFORM set_config('request.jwt.claim.sub',admin_id::text,true);
 rejected:=false;
 BEGIN UPDATE public.loyalty_stamps SET quantity=99 WHERE account_id=account; EXCEPTION WHEN insufficient_privilege THEN rejected:=true; END;
 ASSERT rejected, 'purchase history cannot be edited even by an admin';
 rejected:=false;
 BEGIN UPDATE public.loyalty_audit_logs SET action='tampered' WHERE account_id=account; EXCEPTION WHEN insufficient_privilege THEN rejected:=true; END;
 ASSERT rejected, 'audit history cannot be edited';
 SET LOCAL ROLE authenticated;
 result:=public.loyalty_record_sale_and_stamp(customer,'Eggs','eggs',1,'crate',5000);
 ASSERT EXISTS(SELECT 1 FROM public.sales_records WHERE id=(result->>'sale_id')::uuid), 'authenticated admin saves and reads back through real RLS';
 rejected:=false;
 BEGIN UPDATE public.loyalty_accounts SET current_count=100 WHERE id=account; EXCEPTION WHEN insufficient_privilege THEN rejected:=true; END;
 ASSERT rejected, 'even admin client mutations must go through RPCs';
 RESET ROLE;
 RAISE EXCEPTION USING ERRCODE='ZL001',MESSAGE='Rewards integration fixtures rolled back';
 EXCEPTION WHEN SQLSTATE 'ZL001' THEN NULL;
 END;
END;
$tests$;

-- Focused deployment regressions, with independent rollback-only fixtures.
DO $deployment_tests$
DECLARE
 admin_id uuid; customer uuid; account uuid; result jsonb; rejected boolean;
BEGIN
 BEGIN
  SELECT user_id INTO admin_id FROM public.user_roles WHERE role='admin' LIMIT 1;
  IF admin_id IS NULL THEN RAISE EXCEPTION 'An existing admin is required'; END IF;
  PERFORM set_config('request.jwt.claim.sub',admin_id::text,true);
  PERFORM set_config('request.jwt.claim.role','authenticated',true);
  UPDATE public.loyalty_settings SET is_active=true;
  INSERT INTO public.customers(name,phone) VALUES('Rewards deployment rollback fixture','08000000002') RETURNING id INTO customer;
  result:=public.loyalty_record_sale_and_stamp(customer,'Eggs','eggs',1,'crate',5000,'unpaid',0);
  ASSERT (SELECT payment_status='pending' AND amount_paid=0 AND total_amount=5000 FROM public.sales_records WHERE id=(result->>'sale_id')::uuid), 'Rewards unpaid choice must store canonical pending status and zero payment';
  SELECT id INTO account FROM public.loyalty_accounts WHERE customer_id=customer;
  rejected:=false;
  BEGIN DELETE FROM public.loyalty_stamps WHERE account_id=account; EXCEPTION WHEN insufficient_privilege THEN rejected:=true; END;
  ASSERT rejected, 'stamp history cannot be deleted';
  PERFORM public.loyalty_reset_cycle(account,'Deployment regression');
  rejected:=false;
  BEGIN DELETE FROM public.loyalty_audit_logs WHERE account_id=account; EXCEPTION WHEN insufficient_privilege THEN rejected:=true; END;
  ASSERT rejected, 'audit history cannot be deleted';
  RAISE EXCEPTION USING ERRCODE='ZL002',MESSAGE='Deployment fixtures rolled back';
 EXCEPTION WHEN SQLSTATE 'ZL002' THEN NULL;
 END;
END;
$deployment_tests$;