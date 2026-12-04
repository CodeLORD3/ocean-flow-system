DO $$
DECLARE definition text;
BEGIN
 definition:=pg_get_functiondef('public.manual_stamp_apply_day(jsonb,text)'::regprocedure);
 definition:=replace(definition,'type,occurred_at,arbetsdag,source','type,occurred_at,source');
 definition:=replace(definition,'t.type,t.occurred_at,d,''correction''','t.type,t.occurred_at,''correction''');
 definition:=replace(definition,'t.type,at,d,''correction''','t.type,at,''correction''');
 definition:=replace(definition,'r->>''type'',at,d,''manual''','r->>''type'',at,''manual''');
 IF definition=pg_get_functiondef('public.manual_stamp_apply_day(jsonb,text)'::regprocedure) THEN RAISE EXCEPTION 'Expected generated-day inserts not found'; END IF;
 EXECUTE definition;
END $$;