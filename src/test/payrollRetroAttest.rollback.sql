-- Rollback check, also applied as migration. All fixtures are rolled back inside the block.
DO $$
DECLARE emp uuid; staffid uuid:=gen_random_uuid(); storeid uuid:=gen_random_uuid(); le text:='retro-attest-'||gen_random_uuid()::text;
 paidp uuid:=gen_random_uuid(); openp uuid:=gen_random_uuid(); payload jsonb; preview jsonb; n int; d date; ids uuid[]; failed boolean;
BEGIN
 BEGIN
 INSERT INTO public.legal_entities(legal_entity_id,legal_name,org_nr,country,currency) VALUES(le,'Rollback retro','rollback','SE','SEK');
 INSERT INTO public.stores(id,name,city,legal_entity_id,country,currency,locale,slug) VALUES(storeid,'Rollback retro','Test',le,'SE','SEK','sv-SE',le);
 INSERT INTO public.staff(id,first_name,last_name) VALUES(staffid,'Rollback','Retro');
 SELECT id INTO emp FROM public.employees WHERE staff_id=staffid;
 INSERT INTO public.employments(employee_id,legal_entity_id,pay_type,hourly_rate,start_date) VALUES(emp,le,'hourly',160,'2026-01-01');
 INSERT INTO public.payroll_periods(id,legal_entity_id,period,status,period_start,period_end) VALUES
  (paidp,le,'2026-09','exported','2026-08-16','2026-09-15'),(openp,le,'2026-10','open','2026-09-16','2026-10-15');
 UPDATE public.payroll_periods SET source='makrilltrade' WHERE id IN (paidp,openp);
 PERFORM set_config('request.jwt.claim.sub','d6283246-763f-436f-b393-1b919a264503',true);
 FOREACH d IN ARRAY ARRAY['2026-08-20','2026-08-21','2026-08-22']::date[] LOOP
  payload:=jsonb_build_object('employee_id',emp,'store_id',storeid,'day',d,'expected_ids','[]'::jsonb,'rows',jsonb_build_array(
   jsonb_build_object('type','in','occurred_at',(d+time '09:00') AT TIME ZONE 'Europe/Stockholm'),jsonb_build_object('type','ut','occurred_at',(d+time '12:00') AT TIME ZONE 'Europe/Stockholm')));
  preview:=public.preview_manual_stamp('day',payload,'Glömde stämpla in');
  n:=public.save_manual_stamp('day',payload,'Glömde stämpla in',preview->>'token');
 END LOOP;
 SET CONSTRAINTS ALL IMMEDIATE;
 SELECT array_agg(id ORDER BY work_day) INTO ids FROM public.payroll_retro_adjustments WHERE employee_id=emp;
 IF coalesce(array_length(ids,1),0)<>3 OR EXISTS(SELECT 1 FROM public.payroll_retro_adjustments WHERE employee_id=emp AND status<>'pending_attest') THEN RAISE EXCEPTION 'Expected 3 pending retros'; END IF;
 PERFORM public.include_payroll_retro(openp);
 IF EXISTS(SELECT 1 FROM public.payroll_lines WHERE period_id=openp AND source_type='payroll_retro') THEN RAISE EXCEPTION 'Unattested retro reached payroll'; END IF;
 -- attested: included exactly once, even if inclusion runs again
 PERFORM public.decide_payroll_retro(ids[1],'attested',NULL);
 PERFORM public.include_payroll_retro(openp); PERFORM public.include_payroll_retro(openp);
 IF (SELECT count(*) FROM public.payroll_lines WHERE period_id=openp AND source_ref=ids[1]::text)<>1 OR (SELECT unit_amount FROM public.payroll_lines WHERE source_ref=ids[1]::text)<>480 THEN RAISE EXCEPTION 'Attested retro not included exactly once'; END IF;
 IF (SELECT status FROM public.payroll_retro_adjustments WHERE id=ids[1])<>'included' THEN RAISE EXCEPTION 'Status not included'; END IF;
 -- rejected: needs comment, never included
 failed:=false; BEGIN PERFORM public.decide_payroll_retro(ids[2],'rejected',' '); EXCEPTION WHEN OTHERS THEN failed:=true; END;
 IF NOT failed THEN RAISE EXCEPTION 'Reject without comment allowed'; END IF;
 PERFORM public.decide_payroll_retro(ids[2],'rejected','Arbetade inte den dagen');
 PERFORM public.include_payroll_retro(openp);
 IF EXISTS(SELECT 1 FROM public.payroll_lines WHERE source_ref IN (ids[2]::text,ids[3]::text)) THEN RAISE EXCEPTION 'Rejected or pending retro included'; END IF;
 IF (SELECT count(*) FROM public.payroll_retro_decisions WHERE adjustment_id IN (ids[1],ids[2]))<>2 THEN RAISE EXCEPTION 'Decisions not logged'; END IF;
 IF EXISTS(SELECT 1 FROM public.payroll_lines WHERE period_id=paidp) THEN RAISE EXCEPTION 'Paid payroll modified'; END IF;
 RAISE SQLSTATE 'ZX003' USING MESSAGE='All assertions passed';
 EXCEPTION WHEN SQLSTATE 'ZX003' THEN RAISE NOTICE 'PASS: pending not paid, attested once, rejected not paid; rolled back';
 END;
 IF EXISTS(SELECT 1 FROM public.legal_entities WHERE legal_entity_id=le) THEN RAISE EXCEPTION 'Rollback fixture remains'; END IF;
END $$;
