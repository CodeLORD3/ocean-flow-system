DO $$
DECLARE v_definition text;
BEGIN
 SELECT pg_get_functiondef('public.butikspris_publish(uuid,jsonb,uuid,boolean)'::regprocedure) INTO v_definition;
 IF position('SELECT email INTO v_email FROM public.profiles WHERE id=p_actor;' IN v_definition)=0 THEN RAISE EXCEPTION 'Expected actor lookup not found'; END IF;
 v_definition:=replace(v_definition,'SELECT email INTO v_email FROM public.profiles WHERE id=p_actor;','SELECT email INTO v_email FROM public.staff WHERE user_id=p_actor LIMIT 1;');
 EXECUTE v_definition;
END $$;