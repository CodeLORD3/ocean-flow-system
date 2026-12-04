-- Run using the database SQL tool; every fixture and clock sync is rolled back.
-- Uses a real hourly employment and a verified empty day in an exported period.
BEGIN;
SELECT set_config('request.jwt.claim.sub','d6283246-763f-436f-b393-1b919a264503',true);
DO $$
DECLARE payload jsonb; preview jsonb; baseline jsonb; result record; blocked boolean;
  employee uuid; store uuid; v_period_id uuid; hourly numeric; note_value text; op text;
BEGIN
  FOREACH note_value IN ARRAY ARRAY['',E' \t\n ',chr(160),'ab'] LOOP
    FOREACH op IN ARRAY ARRAY['day','clock_in','clock_out','correct','entry'] LOOP
      blocked:=false;
      BEGIN PERFORM public.save_manual_stamp(op,'{}',note_value,NULL);
      EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Skriv en orsak%' THEN RAISE; END IF; blocked:=true; END;
      IF NOT blocked THEN RAISE EXCEPTION 'Missing reason accepted: %',op; END IF;
    END LOOP;
    blocked:=false;
    BEGIN PERFORM public.manual_clock_in(NULL,NULL,'[]',note_value);
    EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Skriv en orsak%' THEN RAISE; END IF; blocked:=true; END;
    IF NOT blocked THEN RAISE EXCEPTION 'Clock-in bypass'; END IF;
    blocked:=false;
    BEGIN PERFORM public.forgotten_clock_out(NULL,'[]',note_value);
    EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Skriv en orsak%' THEN RAISE; END IF; blocked:=true; END;
    IF NOT blocked THEN RAISE EXCEPTION 'Clock-out bypass'; END IF;
    blocked:=false;
    BEGIN PERFORM public.correct_time_entries('[]',note_value);
    EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Skriv en orsak%' THEN RAISE; END IF; blocked:=true; END;
    IF NOT blocked THEN RAISE EXCEPTION 'Correction bypass'; END IF;
  END LOOP;
  SELECT e.employee_id,e.store_id,p.id,e.hourly_rate INTO employee,store,v_period_id,hourly
  FROM public.employments e JOIN public.payroll_periods p ON p.legal_entity_id=e.legal_entity_id
  WHERE p.period='2026-10' AND p.status='exported' AND e.pay_type='hourly' AND e.hourly_rate>0
    AND e.store_id IS NOT NULL AND (e.start_date IS NULL OR e.start_date<='2026-09-22')
    AND (e.end_date IS NULL OR e.end_date>='2026-09-22')
    AND NOT EXISTS(SELECT 1 FROM public.employments x WHERE x.employee_id=e.employee_id AND x.id<>e.id
      AND (x.start_date IS NULL OR x.start_date<='2026-09-22') AND (x.end_date IS NULL OR x.end_date>='2026-09-22'))
    AND NOT EXISTS(SELECT 1 FROM public.time_entries t WHERE t.employee_id=e.employee_id AND (t.occurred_at AT TIME ZONE 'Europe/Stockholm')::date='2026-09-22')
    AND NOT EXISTS(SELECT 1 FROM public.payroll_lines l WHERE l.employee_id=e.employee_id AND l.period_id=p.id AND l.line_date='2026-09-22')
    AND NOT EXISTS(SELECT 1 FROM (SELECT te.type FROM public.time_entries te WHERE te.employee_id=e.employee_id AND te.occurred_at<'2026-09-22T09:00:00+02:00' AND te.correction_kind IS DISTINCT FROM 'void' AND NOT EXISTS(SELECT 1 FROM public.time_entries c WHERE c.corrects_entry_id=te.id) ORDER BY te.occurred_at DESC,te.id LIMIT 1) previous WHERE previous.type<>'ut')
  ORDER BY e.id LIMIT 1;
  IF employee IS NULL THEN RAISE EXCEPTION 'No safe fixture exists; do not modify any existing data'; END IF;
  blocked:=false;
  BEGIN INSERT INTO public.time_entries(employee_id,store_id,type,occurred_at,source,note)
    VALUES(employee,store,'in','2026-09-22T09:00:00+02:00','manual',E' \t ');
  EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Skriv en orsak%' THEN RAISE; END IF; blocked:=true; END;
  IF NOT blocked THEN RAISE EXCEPTION 'Direct row bypass'; END IF;
  SELECT jsonb_agg(to_jsonb(l) ORDER BY l.id) INTO baseline FROM public.payroll_lines l WHERE l.period_id=v_period_id;
  payload:=jsonb_build_object('employee_id',employee,'store_id',store,'day','2026-09-22','expected_ids','[]'::jsonb,'rows',jsonb_build_array(
    jsonb_build_object('type','in','occurred_at','2026-09-22T09:00:00+02:00'),
    jsonb_build_object('type','ut','occurred_at','2026-09-22T12:00:00+02:00')));
  preview:=public.preview_manual_stamp('day',payload,'Orsaksprov: Klockan krånglade');
  IF (preview->'changes'->0->>'hours_diff')::numeric<>3
    OR (preview->'changes'->0->>'amount_diff')::numeric<>3*hourly THEN
    RAISE EXCEPTION '09–12 must be +3 h × hourly wage: %',preview;
  END IF;
  IF EXISTS(SELECT 1 FROM public.time_entries WHERE note='Orsaksprov: Klockan krånglade') THEN RAISE EXCEPTION 'Preview leaked journal rows'; END IF;
  blocked:=false;
  BEGIN PERFORM public.save_manual_stamp('day',payload,'Orsaksprov: Klockan krånglade',NULL);
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE 'Efterjusteringen måste bekräftas%' THEN RAISE; END IF;
    blocked:=true;
  END;
  IF NOT blocked THEN RAISE EXCEPTION 'Paid-period write was accepted without confirmation'; END IF;
  PERFORM public.save_manual_stamp('day',payload,'Orsaksprov: Klockan krånglade',preview->>'token');
  SELECT * INTO result FROM public.payroll_retro_adjustments WHERE employee_id=employee AND reason='Orsaksprov: Klockan krånglade';
  IF NOT FOUND OR result.hours_diff<>3 OR result.amount_diff<>3*hourly OR result.break_after<>0 THEN
    RAISE EXCEPTION 'Wrong stored hours/amount/break';
  END IF;
  IF (SELECT count(*) FROM public.time_entries WHERE employee_id=employee AND note='Orsaksprov: Klockan krånglade')<>2 THEN
    RAISE EXCEPTION 'Stamp annotation missing';
  END IF;
  IF result.note NOT LIKE '%Orsak: Orsaksprov: Klockan krånglade' THEN RAISE EXCEPTION 'Retro annotation missing'; END IF;
  IF result.status<>'included' OR result.included_period_id IS NULL THEN RAISE EXCEPTION 'Fixture must have an eligible next period'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.payroll_lines l WHERE l.period_id=result.included_period_id AND l.source_ref=result.id::text
    AND l.source_type='payroll_retro' AND l.line_type='EFTERJUSTERING' AND l.quantity=1 AND l.unit_amount=3*hourly) THEN
    RAISE EXCEPTION 'Missing next-period amount line';
  END IF;
  -- payroll-compute deletes pending/error lines before recalculating; the retro amount must survive.
  DELETE FROM public.payroll_lines WHERE source_type='payroll_retro' AND source_ref=result.id::text AND export_status='pending';
  PERFORM public.include_payroll_retro(result.included_period_id);
  IF (SELECT count(*) FROM public.payroll_lines WHERE source_ref=result.id::text AND source_type='payroll_retro')<>1 THEN
    RAISE EXCEPTION 'Retro amount was deleted or duplicated during recompute';
  END IF;
  IF (SELECT jsonb_agg(to_jsonb(l) ORDER BY l.id) FROM public.payroll_lines l WHERE l.period_id=v_period_id) IS DISTINCT FROM baseline THEN
    RAISE EXCEPTION 'Original exported payroll lines changed';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.manual_stamp_audit WHERE employee_id=employee AND reason='Orsaksprov: Klockan krånglade' AND created_by='d6283246-763f-436f-b393-1b919a264503') THEN
    RAISE EXCEPTION 'Missing actor audit';
  END IF;
  blocked:=false;
  BEGIN PERFORM public.preview_manual_stamp('day',payload,'Stale day');
  EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Tiderna har ändrats sedan%' THEN RAISE; END IF; blocked:=true; END;
  IF NOT blocked THEN RAISE EXCEPTION 'Stale day was accepted'; END IF;
  RAISE NOTICE 'PASS: 09–12 = +3 h x % = % kr; audit, next payroll, confirmation and stale-day guard',hourly,3*hourly;
  PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
  blocked:=false;
  BEGIN PERFORM public.preview_manual_stamp('day',payload,'Unauthorized');
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM<>'Behörighet saknas' THEN RAISE; END IF;
    blocked:=true;
  END;
  IF NOT blocked THEN RAISE EXCEPTION 'Non-allowlisted user was accepted'; END IF;
END $$;
ROLLBACK;