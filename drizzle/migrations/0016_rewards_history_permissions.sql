REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.loyalty_accounts, public.loyalty_stamps, public.loyalty_rewards, public.loyalty_audit_logs FROM authenticated;
GRANT SELECT ON public.loyalty_accounts, public.loyalty_stamps, public.loyalty_rewards, public.loyalty_audit_logs TO authenticated;

CREATE FUNCTION public.loyalty_protect_history() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF TG_OP = 'DELETE' THEN
  RAISE EXCEPTION 'Rewards history cannot be deleted' USING ERRCODE = '42501';
 END IF;
 IF TG_TABLE_NAME = 'loyalty_stamps' THEN
  IF (to_jsonb(NEW) - ARRAY['sale_id','voided_at','voided_by']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['sale_id','voided_at','voided_by'])
     OR (NEW.sale_id IS DISTINCT FROM OLD.sale_id AND NEW.sale_id IS NOT NULL) THEN
   RAISE EXCEPTION 'Rewards purchase history cannot be edited' USING ERRCODE = '42501';
  END IF;
 ELSE
  IF (to_jsonb(NEW) - ARRAY['account_id','customer_id']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['account_id','customer_id'])
     OR (NEW.account_id IS DISTINCT FROM OLD.account_id AND NEW.account_id IS NOT NULL)
     OR (NEW.customer_id IS DISTINCT FROM OLD.customer_id AND NEW.customer_id IS NOT NULL) THEN
   RAISE EXCEPTION 'Rewards audit history cannot be edited' USING ERRCODE = '42501';
  END IF;
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.loyalty_protect_history() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER loyalty_stamps_immutable BEFORE UPDATE OR DELETE ON public.loyalty_stamps FOR EACH ROW EXECUTE FUNCTION public.loyalty_protect_history();
CREATE TRIGGER loyalty_audit_immutable BEFORE UPDATE OR DELETE ON public.loyalty_audit_logs FOR EACH ROW EXECUTE FUNCTION public.loyalty_protect_history();