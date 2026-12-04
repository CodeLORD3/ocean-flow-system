DO $$
DECLARE definition text;
BEGIN
 definition:=pg_get_functiondef('public.manual_stamp_apply_day(jsonb,text)'::regprocedure);
 -- The row variable t must not shadow the aliases used in the two baseline queries.
 definition:=replace(definition,
 'SELECT coalesce(array_agg(t.id ORDER BY t.id),''{}''::uuid[]) INTO current_ids FROM public.time_entries t WHERE t.employee_id=emp AND coalesce(t.arbetsdag,public.svensk_dag(t.occurred_at))=d AND t.correction_kind IS DISTINCT FROM ''void'' AND NOT EXISTS(SELECT 1 FROM public.time_entries c WHERE c.corrects_entry_id=t.id)',
 'SELECT coalesce(array_agg(te.id ORDER BY te.id),''{}''::uuid[]) INTO current_ids FROM public.time_entries te WHERE te.employee_id=emp AND coalesce(te.arbetsdag,public.svensk_dag(te.occurred_at))=d AND te.correction_kind IS DISTINCT FROM ''void'' AND NOT EXISTS(SELECT 1 FROM public.time_entries c WHERE c.corrects_entry_id=te.id)');
 definition:=replace(definition,
 'SELECT t.type FROM public.time_entries t WHERE t.employee_id=emp AND t.occurred_at<(wanted->0->>''occurred_at'')::timestamptz AND t.correction_kind IS DISTINCT FROM ''void'' AND NOT EXISTS(SELECT 1 FROM public.time_entries c WHERE c.corrects_entry_id=t.id) ORDER BY t.occurred_at DESC,t.id LIMIT 1',
 'SELECT te.type FROM public.time_entries te WHERE te.employee_id=emp AND te.occurred_at<(wanted->0->>''occurred_at'')::timestamptz AND te.correction_kind IS DISTINCT FROM ''void'' AND NOT EXISTS(SELECT 1 FROM public.time_entries c WHERE c.corrects_entry_id=te.id) ORDER BY te.occurred_at DESC,te.id LIMIT 1');
 IF definition=pg_get_functiondef('public.manual_stamp_apply_day(jsonb,text)'::regprocedure) THEN RAISE EXCEPTION 'Expected day helper definition not found'; END IF;
 EXECUTE definition;
END $$;