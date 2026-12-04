-- Rollback check, also applied as migration 0109. All fixtures are rolled back inside the block.
DO $$
DECLARE emp uuid; staffid uuid:=gen_random_uuid(); storeid uuid:=gen_random_uuid(); le text:='attest-test-'||gen_random_uuid()::text;
 openp uuid:=gen_random_uuid(); paidp uuid:=gen_random_uuid(); nextp uuid:=gen_random_uuid(); shiftid uuid:=gen_random_uuid();
 day date:=(now() AT TIME ZONE 'Europe/Stockholm')::date-10; inid uuid; utid uuid; attid uuid; before_min int; after_min int; payload jsonb; preview jsonb; n int; a jsonb;
BEGIN
 BEGIN
 INSERT INTO public.legal_entities(legal_entity_id,legal_name,org_nr,country,currency) VALUES(le,'Rollback attest','rollback','SE','SEK');
 INSERT INTO public.stores(id,name,city,legal_entity_id,country,currency,locale,slug) VALUES(storeid,'Rollback attest','Test',le,'SE','SEK','sv-SE',le);
 INSERT INTO public.staff(id,first_name,last_name) VALUES(staffid,'Rollback','Attest');
 SELECT id INTO emp FROM public.employees WHERE staff_id=staffid;
 INSERT INTO public.employments(employee_id,legal_entity_id,pay_type,hourly_rate,start_date) VALUES(emp,le,'hourly',160,'2026-01-01');
 INSERT INTO public.payroll_periods(id,legal_entity_id,period,status,period_start,period_end) VALUES
  (paidp,le,'2026-09','exported','2026-08-16','2026-09-15'),
  (nextp,le,'2026-10','exported','2026-09-16','2026-10-15'),
  (openp,le,to_char(day+interval '1 month' - interval '15 days','YYYY-MM'),'open',NULL,NULL);
 UPDATE public.payroll_periods SET source='makrilltrade' WHERE id IN (paidp,nextp,openp);
 INSERT INTO public.shifts(id,store_id,employee_id,date,start_time,end_time,break_minutes,status) VALUES(shiftid,storeid,emp,day,'09:00','17:00',30,'published');
 INSERT INTO public.time_entries(employee_id,store_id,legal_entity_id,type,occurred_at,source) VALUES(emp,storeid,le,'in',(day+time '09:00') AT TIME ZONE 'Europe/Stockholm','clock') RETURNING id INTO inid;
 INSERT INTO public.time_entries(employee_id,store_id,legal_entity_id,type,occurred_at,source) VALUES(emp,storeid,le,'ut',(day+time '17:00') AT TIME ZONE 'Europe/Stockholm','clock') RETURNING id INTO utid;
 before_min:=(public.manual_stamp_day(emp,day)->>'minutes')::int;
 INSERT INTO public.attestations(store_id,legal_entity_id,date,employee_id,shift_id,computed,status,basis,approved_minutes,decided_at)
  VALUES(storeid,le,day,emp,shiftid,'{"model":"delar","parts":[]}','approved','schema',before_min,now()) RETURNING id INTO attid;

 PERFORM set_config('request.jwt.claim.sub','d6283246-763f-436f-b393-1b919a264503',true);
 payload:=jsonb_build_object('employee_id',emp,'store_id',storeid,'day',day,'expected_ids',jsonb_build_array(inid,utid),'rows',jsonb_build_array(
  jsonb_build_object('id',inid,'type','in','occurred_at',(day+time '09:00') AT TIME ZONE 'Europe/Stockholm'),
  jsonb_build_object('id',utid,'type','ut','occurred_at',(day+time '18:00') AT TIME ZONE 'Europe/Stockholm')));
 preview:=public.preview_manual_stamp('day',payload,'Glömde stämpla ut');
 n:=public.save_manual_stamp('day',payload,'Glömde stämpla ut',preview->>'token');
 SET CONSTRAINTS ALL IMMEDIATE;
 SELECT approved_minutes INTO after_min FROM public.attestations WHERE id=attid AND status='approved' AND decided_by='d6283246-763f-436f-b393-1b919a264503';
 IF after_min IS DISTINCT FROM before_min+60 THEN RAISE EXCEPTION 'Expected attest % + 60, got %',before_min,after_min; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.attestation_journal WHERE attestation_id=attid AND action='efterstampling' AND note LIKE '%Glömde stämpla ut') THEN RAISE EXCEPTION 'Journal missing'; END IF;
 SELECT attest_update INTO a FROM public.manual_stamp_audit WHERE employee_id=emp AND work_day=day;
 IF a->>'status'<>'approved' OR a->>'payroll'<>'omräkning startad' THEN RAISE EXCEPTION 'Audit not updated: %',a; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.manual_stamp_payroll_requests WHERE id=(a->>'request_id')::uuid AND used_at IS NULL) THEN RAISE EXCEPTION 'Payroll recompute not requested'; END IF;
 IF (SELECT total_minutes FROM public.berakna_arbetstid(emp,day,day)) IS DISTINCT FROM after_min THEN RAISE EXCEPTION 'Payroll engine does not follow new attest'; END IF;
 RAISE NOTICE 'PASS (a): attest % -> % min (+60), approved by Caisa with reason, payroll recompute requested',before_min,after_min;

 payload:=jsonb_build_object('employee_id',emp,'store_id',storeid,'day','2026-08-23','expected_ids','[]'::jsonb,'rows',jsonb_build_array(
  jsonb_build_object('type','in','occurred_at','2026-08-23T09:00:00+02:00'),jsonb_build_object('type','ut','occurred_at','2026-08-23T12:00:00+02:00')));
 preview:=public.preview_manual_stamp('day',payload,'Glömde stämpla in');
 n:=public.save_manual_stamp('day',payload,'Glömde stämpla in',preview->>'token');
 SET CONSTRAINTS ALL IMMEDIATE;
 IF (SELECT count(*) FROM public.payroll_retro_adjustments WHERE employee_id=emp AND work_day='2026-08-23')<>1 THEN RAISE EXCEPTION 'Expected exactly one retro'; END IF;
 IF (SELECT amount_diff FROM public.payroll_retro_adjustments WHERE employee_id=emp) IS DISTINCT FROM 480::numeric THEN RAISE EXCEPTION 'Retro amount wrong'; END IF;
 IF (SELECT attest_update->>'status' FROM public.manual_stamp_audit WHERE employee_id=emp AND work_day='2026-08-23')<>'skipped' THEN RAISE EXCEPTION 'Paid day attest must be left to the retro'; END IF;
 IF EXISTS(SELECT 1 FROM public.attestations WHERE employee_id=emp AND date='2026-08-23') THEN RAISE EXCEPTION 'Paid day got a second payment path'; END IF;
 IF EXISTS(SELECT 1 FROM public.payroll_lines WHERE period_id=paidp) THEN RAISE EXCEPTION 'Paid payroll modified'; END IF;
 RAISE SQLSTATE 'ZX002' USING MESSAGE='All assertions passed';
 EXCEPTION WHEN SQLSTATE 'ZX002' THEN RAISE NOTICE 'PASS (a)+(b); all fixtures rolled back';
 END;
 IF EXISTS(SELECT 1 FROM public.legal_entities WHERE legal_entity_id=le) THEN RAISE EXCEPTION 'Rollback fixture remains'; END IF;
END $$;
