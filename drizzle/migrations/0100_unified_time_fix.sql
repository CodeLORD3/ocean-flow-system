CREATE FUNCTION public.manual_stamp_day_view(_employee uuid,_day date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
 IF NOT public.can_forgotten_clock_out() THEN RAISE EXCEPTION 'Behörighet saknas'; END IF;
 SELECT jsonb_build_object('entries',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.occurred_at,t.id) FROM public.time_entries t WHERE t.employee_id=_employee AND coalesce(t.arbetsdag,public.svensk_dag(t.occurred_at))=_day AND t.correction_kind IS DISTINCT FROM 'void' AND NOT EXISTS(SELECT 1 FROM public.time_entries c WHERE c.corrects_entry_id=t.id)),'[]'::jsonb),'shifts',coalesce((SELECT jsonb_agg(to_jsonb(s) ORDER BY s.start_time,s.id) FROM public.shifts s WHERE s.employee_id=_employee AND s.date=_day AND s.published_at IS NOT NULL),'[]'::jsonb),'work',public.manual_stamp_day(_employee,_day)) INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.manual_stamp_day_view(uuid,date) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.manual_stamp_day_view(uuid,date) TO authenticated,service_role;

CREATE FUNCTION public.manual_stamp_apply_day(_payload jsonb,_note text) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE emp uuid:=(_payload->>'employee_id')::uuid; d date:=(_payload->>'day')::date; sid uuid:=nullif(_payload->>'store_id','')::uuid;
 current_ids uuid[]; expected uuid[]; used uuid[]:='{}'; wanted jsonb:=_payload->'rows'; r jsonb; t public.time_entries; at timestamptz; prev timestamptz; state text:='out'; n int:=0; le text; ws uuid;
BEGIN
 IF NOT public.can_forgotten_clock_out() THEN RAISE EXCEPTION 'Behörighet saknas'; END IF;
 IF emp IS NULL OR d IS NULL OR NOT EXISTS(SELECT 1 FROM public.employees WHERE id=emp) THEN RAISE EXCEPTION 'Välj person och dag'; END IF;
 IF jsonb_typeof(wanted) IS DISTINCT FROM 'array' OR jsonb_array_length(wanted)>200 OR jsonb_typeof(_payload->'expected_ids') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Kontrollera tiderna'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(emp::text||d::text,0));
 SELECT coalesce(array_agg(t.id ORDER BY t.id),'{}'::uuid[]) INTO current_ids FROM public.time_entries t WHERE t.employee_id=emp AND coalesce(t.arbetsdag,public.svensk_dag(t.occurred_at))=d AND t.correction_kind IS DISTINCT FROM 'void' AND NOT EXISTS(SELECT 1 FROM public.time_entries c WHERE c.corrects_entry_id=t.id);
 SELECT coalesce(array_agg(x::uuid ORDER BY x::uuid),'{}'::uuid[]) INTO expected FROM jsonb_array_elements_text(_payload->'expected_ids') x;
 IF current_ids IS DISTINCT FROM expected THEN RAISE EXCEPTION 'Tiderna har ändrats sedan du öppnade dagen. Öppna dagen igen innan du sparar.'; END IF;
 SELECT legal_entity_id INTO le FROM public.stores WHERE id=sid;
 SELECT id INTO ws FROM public.work_sites WHERE store_id=sid AND is_active ORDER BY sort_order NULLS LAST,created_at LIMIT 1;
 FOR r IN SELECT * FROM jsonb_array_elements(wanted) LOOP
  at:=(r->>'occurred_at')::timestamptz;
  IF at IS NULL OR public.svensk_dag(at)<>d THEN RAISE EXCEPTION 'Alla tider måste ligga på den valda dagen'; END IF;
  IF at>now()+interval '5 minutes' THEN RAISE EXCEPTION 'Tiden får inte vara i framtiden'; END IF;
  IF prev IS NOT NULL AND at<=prev THEN RAISE EXCEPTION 'Tiderna måste komma i ordning och rasten ligga inom passet'; END IF;
  IF r->>'type'='in' AND state='out' THEN state:='work';
  ELSIF r->>'type'='rast_start' AND state='work' THEN state:='break';
  ELSIF r->>'type'='rast_slut' AND state='break' THEN state:='work';
  ELSIF r->>'type'='ut' AND state='work' THEN state:='out';
  ELSE RAISE EXCEPTION 'Kontrollera In, Ut och Rast. Passen får inte överlappa.'; END IF;
  IF r->>'id' IS NOT NULL THEN
   SELECT * INTO t FROM public.time_entries WHERE id=(r->>'id')::uuid;
   IF NOT FOUND OR NOT(t.id=ANY(current_ids)) OR t.id=ANY(used) OR t.type IS DISTINCT FROM r->>'type' THEN RAISE EXCEPTION 'Tiderna har ändrats. Öppna dagen igen.'; END IF;
   used:=array_append(used,t.id);
  ELSIF NOT EXISTS(SELECT 1 FROM public.stores WHERE id=sid) THEN RAISE EXCEPTION 'Välj arbetsplats'; END IF;
  prev:=at;
 END LOOP;
 -- A new day must not create a second open shift after an earlier forgotten clock-out.
 IF cardinality(current_ids)=0 AND jsonb_array_length(wanted)>0 AND EXISTS(SELECT 1 FROM (SELECT t.type FROM public.time_entries t WHERE t.employee_id=emp AND t.occurred_at<(wanted->0->>'occurred_at')::timestamptz AND t.correction_kind IS DISTINCT FROM 'void' AND NOT EXISTS(SELECT 1 FROM public.time_entries c WHERE c.corrects_entry_id=t.id) ORDER BY t.occurred_at DESC,t.id LIMIT 1) previous WHERE previous.type<>'ut') THEN RAISE EXCEPTION 'Personen har ett tidigare pass utan utstämpling. Rätta det passet först.'; END IF;
 -- Removed rows are voided, never deleted. All writes and payroll/audit triggers share one transaction.
 FOR t IN SELECT * FROM public.time_entries WHERE id=ANY(current_ids) AND NOT(id=ANY(used)) LOOP
  INSERT INTO public.time_entries(employee_id,store_id,legal_entity_id,work_site_id,type,occurred_at,arbetsdag,source,corrects_entry_id,correction_kind,created_by,note) VALUES(t.employee_id,t.store_id,t.legal_entity_id,t.work_site_id,t.type,t.occurred_at,d,'correction',t.id,'void',auth.uid(),_note); n:=n+1;
 END LOOP;
 FOR r IN SELECT * FROM jsonb_array_elements(wanted) LOOP
  at:=(r->>'occurred_at')::timestamptz;
  IF r->>'id' IS NOT NULL THEN
   SELECT * INTO t FROM public.time_entries WHERE id=(r->>'id')::uuid;
   IF t.occurred_at=at THEN CONTINUE; END IF;
   INSERT INTO public.time_entries(employee_id,store_id,legal_entity_id,work_site_id,type,occurred_at,arbetsdag,source,corrects_entry_id,correction_kind,created_by,note) VALUES(t.employee_id,t.store_id,t.legal_entity_id,t.work_site_id,t.type,at,d,'correction',t.id,'replace',auth.uid(),_note);
  ELSE
   INSERT INTO public.time_entries(employee_id,store_id,legal_entity_id,work_site_id,type,occurred_at,arbetsdag,source,created_by,note) VALUES(emp,sid,le,ws,r->>'type',at,d,'manual',auth.uid(),_note);
  END IF;
  n:=n+1;
 END LOOP;
 IF n=0 THEN RAISE EXCEPTION 'Inga tider är ändrade'; END IF;
 RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.manual_stamp_apply_day(jsonb,text) FROM public,anon,authenticated;

CREATE OR REPLACE FUNCTION public.manual_stamp_apply(_operation text,_payload jsonb,_note text) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t public.time_entries; le text; ws uuid; n int;
BEGIN
 IF NOT public.can_forgotten_clock_out() THEN RAISE EXCEPTION 'Behörighet saknas'; END IF;
 IF _operation='day' THEN RETURN public.manual_stamp_apply_day(_payload,_note);
 ELSIF _operation='clock_in' THEN RETURN public.manual_clock_in((_payload->>'employee_id')::uuid,(_payload->>'store_id')::uuid,_payload->'rows',_note);
 ELSIF _operation='clock_out' THEN RETURN public.forgotten_clock_out((_payload->>'in_entry_id')::uuid,_payload->'rows',_note);
 ELSIF _operation='correct' THEN RETURN public.correct_time_entries(_payload->'changes',_note);
 ELSIF _operation='entry' THEN
  IF _payload->>'corrects_entry_id' IS NOT NULL THEN
   IF coalesce(_payload->>'correction_kind','replace')='replace' THEN RETURN public.correct_time_entries(jsonb_build_array(jsonb_build_object('entry_id',_payload->>'corrects_entry_id','occurred_at',_payload->>'occurred_at')),_note); END IF;
   SELECT * INTO t FROM public.time_entries WHERE id=(_payload->>'corrects_entry_id')::uuid;
   IF NOT FOUND THEN RAISE EXCEPTION 'Stämplingen saknas'; END IF;
   INSERT INTO public.time_entries(employee_id,store_id,legal_entity_id,work_site_id,type,occurred_at,source,corrects_entry_id,correction_kind,created_by,note) VALUES(t.employee_id,t.store_id,t.legal_entity_id,t.work_site_id,t.type,t.occurred_at,'correction',t.id,'void',auth.uid(),_note); RETURN 1;
  END IF;
  SELECT legal_entity_id INTO le FROM public.stores WHERE id=(_payload->>'store_id')::uuid;
  IF NOT FOUND THEN RAISE EXCEPTION 'Välj butik'; END IF;
  SELECT id INTO ws FROM public.work_sites WHERE store_id=(_payload->>'store_id')::uuid AND is_active ORDER BY sort_order NULLS LAST,created_at LIMIT 1;
  INSERT INTO public.time_entries(employee_id,store_id,legal_entity_id,work_site_id,type,occurred_at,source,created_by,note) VALUES((_payload->>'employee_id')::uuid,(_payload->>'store_id')::uuid,le,ws,_payload->>'type',(_payload->>'occurred_at')::timestamptz,'manual',auth.uid(),_note); RETURN 1;
 END IF;
 RAISE EXCEPTION 'Okänd registrering';
END $$;