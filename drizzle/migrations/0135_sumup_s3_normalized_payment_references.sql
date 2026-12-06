CREATE FUNCTION public.sumup_payment_reference(_reference text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT CASE WHEN _reference LIKE 'urn:sumup:charge:%' THEN split_part(substr(_reference,18),';',1) ELSE _reference END $$;
REVOKE ALL ON FUNCTION public.sumup_payment_reference(text) FROM public,anon,authenticated; GRANT EXECUTE ON FUNCTION public.sumup_payment_reference(text) TO service_role;
DO $$ DECLARE d text; BEGIN
 SELECT pg_get_functiondef('public.sumup_original_sale(text,jsonb,timestamptz)'::regprocedure) INTO d;
 d:=replace(d,'array_agg(DISTINCT v->>''reference'')','array_agg(DISTINCT sumup_payment_reference(v->>''reference''))');
 d:=replace(d,'t.external_receipt_no=ANY(refs)','sumup_payment_reference(t.external_receipt_no)=ANY(refs)');
 d:=replace(d,'p->>''reference''=ANY(refs)','sumup_payment_reference(p->>''reference'')=ANY(refs)'); EXECUTE d;
 SELECT pg_get_functiondef('public.sumup_process_refund(text,jsonb)'::regprocedure) INTO d;
 d:=replace(d,'code:=nullif(_refund->>''transaction_code'','''')','code:=sumup_payment_reference(nullif(_refund->>''transaction_code'',''''))');
 d:=replace(d,'external_receipt_no=code','sumup_payment_reference(external_receipt_no)=code');
 d:=replace(d,'p->>''reference''=code','sumup_payment_reference(p->>''reference'')=code'); EXECUTE d;
END $$;