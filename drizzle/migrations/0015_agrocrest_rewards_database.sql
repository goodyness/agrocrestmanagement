CREATE TABLE public.loyalty_settings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), singleton boolean NOT NULL DEFAULT true UNIQUE CHECK(singleton),
 is_active boolean NOT NULL DEFAULT true, max_gap_days integer NOT NULL DEFAULT 5 CHECK(max_gap_days>=1),
 warning_days_before integer NOT NULL DEFAULT 1 CHECK(warning_days_before>=0 AND warning_days_before<max_gap_days),
 max_stamps_per_day integer NOT NULL DEFAULT 2 CHECK(max_stamps_per_day>=1),
 updated_by uuid, updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.loyalty_settings TO authenticated;
GRANT ALL ON public.loyalty_settings TO service_role;
ALTER TABLE public.loyalty_settings ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.loyalty_tiers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tier_order integer NOT NULL UNIQUE CHECK(tier_order>=1),
 target_count integer NOT NULL UNIQUE CHECK(target_count>=1), reward_name text NOT NULL CHECK(length(trim(reward_name))>0), reward_description text,
 is_active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.loyalty_tiers TO authenticated;
GRANT ALL ON public.loyalty_tiers TO service_role;
ALTER TABLE public.loyalty_tiers ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.loyalty_accounts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), customer_id uuid NOT NULL UNIQUE REFERENCES public.customers(id) ON DELETE CASCADE,
 qr_token text NOT NULL UNIQUE DEFAULT encode(extensions.gen_random_bytes(16),'hex'),
 cycle_number integer NOT NULL DEFAULT 1 CHECK(cycle_number>=1), current_count integer NOT NULL DEFAULT 0 CHECK(current_count>=0),
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','broken')), last_purchase_at timestamptz, last_purchase_date date,
 broken_at timestamptz, count_before_break integer CHECK(count_before_break>=0), last_warning_sent_for_date date,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.loyalty_accounts TO authenticated;
GRANT ALL ON public.loyalty_accounts TO service_role;
ALTER TABLE public.loyalty_accounts ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.loyalty_stamps (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), account_id uuid NOT NULL REFERENCES public.loyalty_accounts(id) ON DELETE CASCADE,
 customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
 sale_id uuid UNIQUE REFERENCES public.sales_records(id) ON DELETE SET NULL,
 cycle_number integer NOT NULL CHECK(cycle_number>=1), slot_number integer NOT NULL CHECK(slot_number>=1), sale_date date NOT NULL,
 product_name text NOT NULL, quantity numeric NOT NULL CHECK(quantity>0), unit text NOT NULL, total_amount numeric NOT NULL CHECK(total_amount>0),
 recorded_by uuid, voided_at timestamptz, voided_by uuid, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(account_id,cycle_number,slot_number)
);
GRANT SELECT ON public.loyalty_stamps TO authenticated;
GRANT ALL ON public.loyalty_stamps TO service_role;
ALTER TABLE public.loyalty_stamps ENABLE ROW LEVEL SECURITY;
CREATE INDEX loyalty_stamps_daily ON public.loyalty_stamps(customer_id,sale_date) WHERE voided_at IS NULL;
CREATE TABLE public.loyalty_rewards (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), account_id uuid NOT NULL REFERENCES public.loyalty_accounts(id) ON DELETE CASCADE,
 customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE, tier_id uuid NOT NULL REFERENCES public.loyalty_tiers(id),
 cycle_number integer NOT NULL CHECK(cycle_number>=1), reward_name text NOT NULL, target_count integer NOT NULL CHECK(target_count>=1),
 status text NOT NULL DEFAULT 'unlocked' CHECK(status IN ('unlocked','delivered')), unlocked_at timestamptz NOT NULL DEFAULT now(),
 delivered_at timestamptz, delivered_by uuid, UNIQUE(account_id,tier_id,cycle_number),
 CHECK((status='unlocked' AND delivered_at IS NULL AND delivered_by IS NULL) OR (status='delivered' AND delivered_at IS NOT NULL AND delivered_by IS NOT NULL))
);
GRANT SELECT ON public.loyalty_rewards TO authenticated;
GRANT ALL ON public.loyalty_rewards TO service_role;
ALTER TABLE public.loyalty_rewards ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.loyalty_staff_permissions (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 can_record_sales boolean NOT NULL DEFAULT false, can_redeem_rewards boolean NOT NULL DEFAULT false,
 granted_by uuid, updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.loyalty_staff_permissions TO authenticated;
GRANT ALL ON public.loyalty_staff_permissions TO service_role;
ALTER TABLE public.loyalty_staff_permissions ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.loyalty_audit_logs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), account_id uuid REFERENCES public.loyalty_accounts(id) ON DELETE SET NULL,
 customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL, action text NOT NULL, actor_id uuid,
 details jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.loyalty_audit_logs TO authenticated;
GRANT ALL ON public.loyalty_audit_logs TO service_role;
ALTER TABLE public.loyalty_audit_logs ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.loyalty_auth_rate_limits (
 key text PRIMARY KEY, attempts integer NOT NULL DEFAULT 1 CHECK(attempts>=0), window_start timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.loyalty_auth_rate_limits TO service_role;
ALTER TABLE public.loyalty_auth_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.loyalty_settings,public.loyalty_tiers,public.loyalty_accounts,public.loyalty_stamps,public.loyalty_rewards,public.loyalty_staff_permissions,public.loyalty_audit_logs,public.loyalty_auth_rate_limits FROM PUBLIC,anon;
REVOKE ALL ON public.loyalty_auth_rate_limits FROM authenticated;
INSERT INTO public.loyalty_settings DEFAULT VALUES;
INSERT INTO public.loyalty_tiers(tier_order,target_count,reward_name,reward_description) VALUES
 (1,10,'Starter gift','Example reward — configure before launch'),(2,25,'Regular customer gift','Example reward — configure before launch'),(3,40,'Loyal customer gift','Example reward — configure before launch');

CREATE FUNCTION public.loyalty_has_permission(_redeem boolean DEFAULT false) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.loyalty_staff_permissions p JOIN public.user_roles r ON r.user_id=p.user_id
 WHERE p.user_id=auth.uid() AND CASE WHEN _redeem THEN p.can_redeem_rewards ELSE p.can_record_sales END
 AND (r.role='partner' OR (r.role='farm_manager' AND public.manager_is_active() AND NOT public.manager_has_pending_report(auth.uid()))));
$$;
CREATE FUNCTION public.loyalty_can_record_sale() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND (public.is_app_admin() OR public.is_farm_staff() OR public.loyalty_has_permission(false));
$$;
CREATE FUNCTION public.loyalty_can_view_account(_account_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND (public.is_app_admin() OR public.is_farm_staff() OR
 ((public.loyalty_has_permission(false) OR public.loyalty_has_permission(true)) AND (
 (public.has_app_role('farm_manager') AND EXISTS(SELECT 1 FROM public.loyalty_accounts a WHERE a.id=_account_id AND public.manager_can_read(a.created_at)) AND NOT EXISTS(
 SELECT 1 FROM public.loyalty_stamps st JOIN public.sales_records s ON s.id=st.sale_id WHERE st.account_id=_account_id AND NOT public.manager_can_read_sale(s.created_at,s.batch_id,s.id))) OR
 (public.has_app_role('partner') AND EXISTS(SELECT 1 FROM public.loyalty_stamps st JOIN public.sales_records s ON s.id=st.sale_id WHERE st.account_id=_account_id AND public.partner_has_batch(s.batch_id)) AND NOT EXISTS(
 SELECT 1 FROM public.loyalty_stamps st LEFT JOIN public.sales_records s ON s.id=st.sale_id WHERE st.account_id=_account_id AND (s.id IS NULL OR NOT public.partner_has_batch(s.batch_id)))))));
$$;
CREATE POLICY loyalty_settings_admin ON public.loyalty_settings FOR ALL TO authenticated USING(public.is_app_admin()) WITH CHECK(public.is_app_admin());
CREATE POLICY loyalty_settings_staff_read ON public.loyalty_settings FOR SELECT TO authenticated USING(public.is_farm_staff() OR public.loyalty_has_permission(false) OR public.loyalty_has_permission(true));
CREATE POLICY loyalty_tiers_admin ON public.loyalty_tiers FOR ALL TO authenticated USING(public.is_app_admin()) WITH CHECK(public.is_app_admin());
CREATE POLICY loyalty_tiers_staff_read ON public.loyalty_tiers FOR SELECT TO authenticated USING(public.is_farm_staff() OR public.loyalty_has_permission(false) OR public.loyalty_has_permission(true));
CREATE POLICY loyalty_permissions_admin ON public.loyalty_staff_permissions FOR ALL TO authenticated USING(public.is_app_admin()) WITH CHECK(public.is_app_admin());
CREATE POLICY loyalty_audit_admin_read ON public.loyalty_audit_logs FOR SELECT TO authenticated USING(public.is_app_admin());
CREATE POLICY loyalty_accounts_read ON public.loyalty_accounts FOR SELECT TO authenticated USING(public.loyalty_can_view_account(id));
CREATE POLICY loyalty_stamps_read ON public.loyalty_stamps FOR SELECT TO authenticated USING(public.loyalty_can_view_account(account_id));
CREATE POLICY loyalty_rewards_read ON public.loyalty_rewards FOR SELECT TO authenticated USING(public.loyalty_can_view_account(account_id));

CREATE FUNCTION public.loyalty_log_permission() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 INSERT INTO public.loyalty_audit_logs(action,actor_id,details) VALUES('permission_updated',auth.uid(),jsonb_build_object('before',CASE WHEN TG_OP='INSERT' THEN NULL ELSE to_jsonb(OLD) END,'after',CASE WHEN TG_OP='DELETE' THEN NULL ELSE to_jsonb(NEW) END));
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; NEW.granted_by:=auth.uid(); NEW.updated_at:=now(); RETURN NEW;
END; $$;
CREATE TRIGGER loyalty_permission_audit BEFORE INSERT OR UPDATE OR DELETE ON public.loyalty_staff_permissions FOR EACH ROW EXECUTE FUNCTION public.loyalty_log_permission();
CREATE TRIGGER loyalty_settings_updated BEFORE UPDATE ON public.loyalty_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER loyalty_tiers_updated BEFORE UPDATE ON public.loyalty_tiers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER loyalty_accounts_updated BEFORE UPDATE ON public.loyalty_accounts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE FUNCTION public.loyalty_record_sale_and_stamp(
 _customer_id uuid,_product_name text,_product_type text,_quantity numeric,_unit text,_price_per_unit numeric,
 _payment_status text DEFAULT 'paid',_amount_paid numeric DEFAULT 0,_batch_id uuid DEFAULT NULL,_branch_id uuid DEFAULT NULL,_sale_date date DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.customers; a public.loyalty_accounts; cfg public.loyalty_settings; b public.livestock_batches;
 sale uuid; sale_day date:=(now() AT TIME ZONE 'Africa/Lagos')::date; total numeric; paid numeric; daily_count integer; awarded boolean:=false; unlocked jsonb:='[]'::jsonb;
BEGIN
 IF NOT public.loyalty_can_record_sale() THEN RAISE EXCEPTION 'Not authorized to record loyalty sales' USING ERRCODE='42501'; END IF;
 IF _sale_date IS NOT NULL AND _sale_date<>sale_day THEN RAISE EXCEPTION 'Loyalty sales must use today''s farm date'; END IF;
 IF _quantity IS NULL OR _quantity<=0 OR _quantity::text IN ('NaN','Infinity','-Infinity') OR _price_per_unit IS NULL OR _price_per_unit<=0 OR _price_per_unit::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Quantity and price must be positive finite numbers'; END IF;
 IF length(trim(coalesce(_product_name,''))) NOT BETWEEN 1 AND 200 OR length(trim(coalesce(_product_type,''))) NOT BETWEEN 1 AND 100 OR length(trim(coalesce(_unit,''))) NOT BETWEEN 1 AND 30 THEN RAISE EXCEPTION 'Product and unit are required'; END IF;
 total:=round(_quantity*_price_per_unit,2);
 IF total<=0 THEN RAISE EXCEPTION 'Sale total must be positive'; END IF;
 IF _payment_status IS NULL OR _payment_status NOT IN ('paid','unpaid','partial') OR _amount_paid IS NULL OR _amount_paid<0 OR _amount_paid>total OR _amount_paid::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Invalid payment details'; END IF;
 paid:=CASE WHEN _payment_status='paid' THEN total ELSE round(_amount_paid,2) END;
 IF (_payment_status='unpaid' AND paid<>0) OR (_payment_status='partial' AND (paid<=0 OR paid>=total)) THEN RAISE EXCEPTION 'Payment amount does not match payment status'; END IF;
 IF public.has_app_role('partner') AND NOT public.is_app_admin() AND (_batch_id IS NULL OR NOT public.partner_has_batch(_batch_id)) THEN RAISE EXCEPTION 'Partners can only record sales for assigned batches' USING ERRCODE='42501'; END IF;
 IF public.has_app_role('farm_manager') AND NOT public.is_app_admin() AND NOT public.manager_can_read_record(now(),_batch_id) THEN RAISE EXCEPTION 'Manager access to this batch is disabled' USING ERRCODE='42501'; END IF;
 IF _batch_id IS NOT NULL THEN
 SELECT * INTO b FROM public.livestock_batches WHERE id=_batch_id FOR SHARE;
 IF NOT FOUND OR NOT b.is_active OR b.availability_status<>'available' THEN RAISE EXCEPTION 'Batch is unavailable'; END IF;
 IF _branch_id IS NOT NULL AND _branch_id IS DISTINCT FROM b.branch_id THEN RAISE EXCEPTION 'Branch does not match batch'; END IF;
 END IF;
 SELECT * INTO c FROM public.customers WHERE id=_customer_id FOR UPDATE;
 IF NOT FOUND OR NOT c.is_active THEN RAISE EXCEPTION 'Customer not found or inactive'; END IF;
 IF trim(coalesce(c.phone,''))='' AND trim(coalesce(c.email,''))='' THEN RAISE EXCEPTION 'Add a customer phone number or email before enrollment'; END IF;
 SELECT * INTO cfg FROM public.loyalty_settings FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Rewards settings are missing'; END IF;
 INSERT INTO public.loyalty_accounts(customer_id) VALUES(c.id) ON CONFLICT(customer_id) DO NOTHING;
 SELECT * INTO a FROM public.loyalty_accounts WHERE customer_id=c.id FOR UPDATE;
 INSERT INTO public.sales_records(customer_id,buyer_name,product_name,product_type,quantity,unit,price_per_unit,total_amount,payment_status,amount_paid,recorded_by,batch_id,branch_id,date)
 VALUES(c.id,c.name,trim(_product_name),trim(_product_type),_quantity,trim(_unit),_price_per_unit,total,_payment_status,paid,auth.uid(),_batch_id,CASE WHEN _batch_id IS NOT NULL THEN b.branch_id ELSE coalesce(_branch_id,c.branch_id) END,sale_day) RETURNING id INTO sale;
 IF _batch_id IS NOT NULL THEN
 INSERT INTO public.batch_sales(batch_id,sales_record_id,customer_id,buyer,product_name,quantity,unit,unit_price,total_amount,payment_status,amount_paid,recorded_by,sale_date)
 VALUES(_batch_id,sale,c.id,c.name,trim(_product_name),_quantity,trim(_unit),_price_per_unit,total,_payment_status,paid,auth.uid(),sale_day);
 END IF;
 IF cfg.is_active THEN
 IF a.status='active' AND a.last_purchase_date IS NOT NULL AND sale_day-a.last_purchase_date>cfg.max_gap_days THEN
 UPDATE public.loyalty_accounts SET status='broken',count_before_break=current_count,broken_at=now() WHERE id=a.id RETURNING * INTO a;
 INSERT INTO public.loyalty_audit_logs(account_id,customer_id,action,actor_id,details) VALUES(a.id,c.id,'streak_broken',auth.uid(),jsonb_build_object('count',a.current_count,'last_purchase_date',a.last_purchase_date));
 END IF;
 IF a.status='broken' THEN
 UPDATE public.loyalty_accounts SET cycle_number=cycle_number+1,current_count=0,status='active',broken_at=NULL,count_before_break=NULL,last_purchase_at=NULL,last_purchase_date=NULL,last_warning_sent_for_date=NULL WHERE id=a.id RETURNING * INTO a;
 INSERT INTO public.loyalty_audit_logs(account_id,customer_id,action,actor_id,details) VALUES(a.id,c.id,'cycle_reset',auth.uid(),jsonb_build_object('reason','purchase_after_break','cycle_number',a.cycle_number));
 END IF;
 SELECT count(*) INTO daily_count FROM public.loyalty_stamps WHERE customer_id=c.id AND sale_date=sale_day AND voided_at IS NULL;
 IF daily_count<cfg.max_stamps_per_day THEN
 UPDATE public.loyalty_accounts SET current_count=current_count+1,last_purchase_at=now(),last_purchase_date=sale_day,last_warning_sent_for_date=NULL WHERE id=a.id RETURNING * INTO a;
 INSERT INTO public.loyalty_stamps(account_id,customer_id,sale_id,cycle_number,slot_number,sale_date,product_name,quantity,unit,total_amount,recorded_by)
 VALUES(a.id,c.id,sale,a.cycle_number,a.current_count,sale_day,trim(_product_name),_quantity,trim(_unit),total,auth.uid());
 WITH gifts AS (INSERT INTO public.loyalty_rewards(account_id,customer_id,tier_id,cycle_number,reward_name,target_count)
 SELECT a.id,c.id,t.id,a.cycle_number,t.reward_name,t.target_count FROM public.loyalty_tiers t WHERE t.is_active AND t.target_count<=a.current_count
 ON CONFLICT(account_id,tier_id,cycle_number) DO NOTHING RETURNING id,reward_name,target_count)
 SELECT coalesce(jsonb_agg(to_jsonb(gifts)),'[]'::jsonb) INTO unlocked FROM gifts;
 awarded:=true;
 ELSE
 UPDATE public.loyalty_accounts SET last_purchase_at=now(),last_purchase_date=sale_day,last_warning_sent_for_date=NULL WHERE id=a.id;
 END IF;
 END IF;
 RETURN jsonb_build_object('sale_id',sale,'stamp_awarded',awarded,'daily_limit_reached',cfg.is_active AND coalesce(daily_count,0)>=cfg.max_stamps_per_day,'new_count',a.current_count,'cycle_number',a.cycle_number,'newly_unlocked_rewards',unlocked,'customer_email',c.email);
END; $$;

CREATE FUNCTION public.loyalty_redeem_reward(_reward_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.loyalty_rewards;
BEGIN
 IF auth.uid() IS NULL OR NOT (public.is_app_admin() OR public.loyalty_has_permission(true)) THEN RAISE EXCEPTION 'Not authorized to deliver rewards' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM public.loyalty_rewards WHERE id=_reward_id FOR UPDATE;
 IF NOT FOUND OR NOT public.loyalty_can_view_account(r.account_id) THEN RAISE EXCEPTION 'Reward not found or inaccessible'; END IF;
 IF r.status<>'unlocked' THEN RAISE EXCEPTION 'Reward already delivered'; END IF;
 UPDATE public.loyalty_rewards SET status='delivered',delivered_at=now(),delivered_by=auth.uid() WHERE id=r.id RETURNING * INTO r;
 INSERT INTO public.loyalty_audit_logs(account_id,customer_id,action,actor_id,details) VALUES(r.account_id,r.customer_id,'reward_delivered',auth.uid(),jsonb_build_object('reward_id',r.id,'reward_name',r.reward_name));
 RETURN to_jsonb(r);
END; $$;
CREATE FUNCTION public.loyalty_restore_streak(_account_id uuid,_note text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.loyalty_accounts; old_data jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_app_admin() THEN RAISE EXCEPTION 'Administrator access required' USING ERRCODE='42501'; END IF;
 SELECT * INTO a FROM public.loyalty_accounts WHERE id=_account_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF;
 old_data:=to_jsonb(a);
 IF a.status='active' AND a.last_purchase_date IS NOT NULL AND (now() AT TIME ZONE 'Africa/Lagos')::date-a.last_purchase_date>(SELECT max_gap_days FROM public.loyalty_settings) THEN
 a.status:='broken'; a.count_before_break:=a.current_count;
 END IF;
 IF a.status<>'broken' THEN RAISE EXCEPTION 'Only a broken streak can be restored'; END IF;
 UPDATE public.loyalty_accounts SET status='active',current_count=coalesce(a.count_before_break,a.current_count),last_purchase_date=(now() AT TIME ZONE 'Africa/Lagos')::date,last_purchase_at=now(),broken_at=NULL,count_before_break=NULL,last_warning_sent_for_date=NULL WHERE id=a.id RETURNING * INTO a;
 INSERT INTO public.loyalty_audit_logs(account_id,customer_id,action,actor_id,details) VALUES(a.id,a.customer_id,'streak_restored',auth.uid(),jsonb_build_object('note',_note,'before',old_data,'after',to_jsonb(a)));
 RETURN to_jsonb(a);
END; $$;
CREATE FUNCTION public.loyalty_reset_cycle(_account_id uuid,_note text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.loyalty_accounts; old_data jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_app_admin() THEN RAISE EXCEPTION 'Administrator access required' USING ERRCODE='42501'; END IF;
 SELECT * INTO a FROM public.loyalty_accounts WHERE id=_account_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF;
 old_data:=to_jsonb(a);
 UPDATE public.loyalty_accounts SET cycle_number=cycle_number+1,current_count=0,status='active',last_purchase_at=NULL,last_purchase_date=NULL,broken_at=NULL,count_before_break=NULL,last_warning_sent_for_date=NULL WHERE id=a.id RETURNING * INTO a;
 INSERT INTO public.loyalty_audit_logs(account_id,customer_id,action,actor_id,details) VALUES(a.id,a.customer_id,'cycle_reset',auth.uid(),jsonb_build_object('note',_note,'before',old_data,'after',to_jsonb(a)));
 RETURN to_jsonb(a);
END; $$;
REVOKE ALL ON FUNCTION public.loyalty_has_permission(boolean),public.loyalty_can_record_sale(),public.loyalty_can_view_account(uuid),public.loyalty_record_sale_and_stamp(uuid,text,text,numeric,text,numeric,text,numeric,uuid,uuid,date),public.loyalty_redeem_reward(uuid),public.loyalty_restore_streak(uuid,text),public.loyalty_reset_cycle(uuid,text),public.loyalty_log_permission() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.loyalty_has_permission(boolean),public.loyalty_can_record_sale(),public.loyalty_can_view_account(uuid),public.loyalty_record_sale_and_stamp(uuid,text,text,numeric,text,numeric,text,numeric,uuid,uuid,date),public.loyalty_redeem_reward(uuid),public.loyalty_restore_streak(uuid,text),public.loyalty_reset_cycle(uuid,text) TO authenticated;
