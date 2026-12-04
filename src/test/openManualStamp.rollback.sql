-- Run with psql -X -v ON_ERROR_STOP=1 -f src/test/openManualStamp.rollback.sql.
-- All fixtures, punches, logs and payroll adjustments are rolled back.
BEGIN;
SELECT set_config('request.jwt.claim.sub','d6283246-763f-436f-b393-1b919a264503',true);
DO $$
DECLARE emp uuid:=gen_random_uuid(); staffid uuid:=gen_random_uuid(); storeid uuid:=gen_random_uuid();
 le text:='open-stamp-test-'||gen_random_uuid()::text; periodid uuid:=gen_random_uuid(); nextid uuid:=gen_random_uuid();
 payload jsonb; preview jsonb; inid uuid; auditid uuid; day date:='2026-08-23'; n int; amount numeric;
BEGIN
 INSERT INTO public.legal_entities(legal_entity_id,legal_name,org_nr,country,currency) VALUES(le,'Rollback efterstämpling','rollback','SE','SEK');
 INSERT INTO public.stores(id,name,city,legal_entity_id,country,currency,locale,slug) VALUES(storeid,'Rollback efterstämpling','Test',le,'SE','SEK','sv-SE',le);
 INSERT INTO public.staff(id,first_name,last_name) VALUES(staffid,'Rollback','Efterstämpling');
 SELECT id INTO emp FROM public.employees WHERE staff_id=staffid;
 IF emp IS NULL THEN RAISE EXCEPTION 'Staff fixture did not create employee'; END IF;
 INSERT INTO public.employments(employee_id,legal_entity_id,pay_type,hourly_rate,start_date) VALUES(emp,le,'hourly',160,'2026-01-01');
 INSERT INTO public.payroll_periods(id,legal_entity_id,period,status,period_start,period_end) VALUES(periodid,le,'2026-09','exported','2026-08-16','2026-09-15');
 INSERT INTO public.payroll_periods(id,legal_entity_id,period,status,period_start,period_end) VALUES(nextid,le,'2026-10','open','2026-09-16','2026-10-15');
 UPDATE public.payroll_periods SET source='makrilltrade' WHERE id IN (periodid,nextid);
 payload:=jsonb_build_object('employee_id',emp,'store_id',storeid,'day',day,'expected_ids','[]'::jsonb,'rows',jsonb_build_array(jsonb_build_object('type','in','occurred_at','2026-08-23T09:00:00+02:00')));
 BEGIN
  PERFORM public.preview_manual_stamp('day',payload,'');
  RAISE EXCEPTION 'Empty reason accepted';
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM NOT LIKE 'Skriv en orsak%' THEN RAISE; END IF;
 END;
 preview:=public.preview_manual_stamp('day',payload,'Glömde stämpla in');
 IF preview->'changes'->0->>'amount_diff' IS NOT NULL THEN RAISE EXCEPTION 'Open preview contains a retro amount'; END IF;
 n:=public.save_manual_stamp('day',payload,'Glömde stämpla in',preview->>'token');
 IF n<>1 THEN RAISE EXCEPTION 'Clock-in must append exactly one row: %',n; END IF;
 IF (SELECT count(*) FROM public.time_entries WHERE employee_id=emp)<>1 THEN RAISE EXCEPTION 'Unexpected Out or break'; END IF;
 SELECT id INTO inid FROM public.time_entries WHERE employee_id=emp AND type='in';
 IF NOT EXISTS(SELECT 1 FROM public.staff_shifts WHERE staff_id=staffid AND time_entry_in_id=inid AND clocked_out_at IS NULL) THEN RAISE EXCEPTION 'Open staff_shifts not synced'; END IF;
 IF EXISTS(SELECT 1 FROM public.payroll_retro_adjustments WHERE employee_id=emp) THEN RAISE EXCEPTION 'Retro created before Out'; END IF;
 SELECT id INTO auditid FROM public.manual_stamp_audit WHERE employee_id=emp;
 IF public.manual_stamp_pending_open(emp,day) IS DISTINCT FROM auditid THEN RAISE EXCEPTION 'Pending open shift not found'; END IF;
 -- Emulate a later request while keeping the entire fixture in this rollback.
 UPDATE public.manual_stamp_audit SET transaction_id=txid_current()-1 WHERE id=auditid;
 PERFORM set_config('request.jwt.claim.sub','',true);
 INSERT INTO public.time_entries(employee_id,store_id,legal_entity_id,type,occurred_at,source) VALUES(emp,storeid,le,'ut','2026-08-23T12:00:00+02:00','clock');
 IF NOT EXISTS(SELECT 1 FROM public.staff_shifts WHERE staff_id=staffid AND time_entry_in_id=inid AND clocked_out_at='2026-08-23T12:00:00+02:00') THEN RAISE EXCEPTION 'Clock Out failed staff_shifts sync'; END IF;
 SELECT amount_diff INTO amount FROM public.payroll_retro_adjustments WHERE employee_id=emp;
 IF amount IS DISTINCT FROM 480::numeric THEN RAISE EXCEPTION 'Expected +3 h × 160 kr = 480 kr, got %',amount; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.payroll_retro_adjustments WHERE employee_id=emp AND hours_diff=3 AND status='included' AND included_period_id=nextid AND reason='Glömde stämpla in') THEN RAISE EXCEPTION 'Retro not included with original reason'; END IF;
 IF EXISTS(SELECT 1 FROM public.payroll_lines WHERE period_id=periodid) THEN RAISE EXCEPTION 'Exported payroll modified'; END IF;
 RAISE NOTICE 'PASS: only In, mandatory reason, no early retro, open/closed staff_shifts, normal clock Out, +3 h / 480 kr in next payroll; original payroll untouched';
END $$;
ROLLBACK;