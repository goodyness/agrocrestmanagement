DO $migration$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.loyalty_record_sale_and_stamp(uuid,text,text,numeric,text,numeric,text,numeric,uuid,uuid,date)'::regprocedure) INTO definition;
 IF position('_payment_status NOT IN (''paid'',''unpaid'',''partial'')' IN definition)=0
    OR position('(_payment_status=''unpaid'' AND paid<>0)' IN definition)=0 THEN
  RAISE EXCEPTION 'Unexpected Rewards payment validation definition';
 END IF;
 definition := replace(definition, E'BEGIN\n IF NOT public.loyalty_can_record_sale()', E'BEGIN\n _payment_status := CASE WHEN _payment_status = ''unpaid'' THEN ''pending'' ELSE _payment_status END;\n IF NOT public.loyalty_can_record_sale()');
 IF position('_payment_status := CASE WHEN' IN definition)=0 THEN
  RAISE EXCEPTION 'Unable to insert Rewards payment normalization';
 END IF;
 definition := replace(definition, '_payment_status NOT IN (''paid'',''unpaid'',''partial'')', '_payment_status NOT IN (''paid'',''pending'',''partial'')');
 definition := replace(definition, '(_payment_status=''unpaid'' AND paid<>0)', '(_payment_status=''pending'' AND paid<>0)');
 EXECUTE definition;
END;
$migration$;