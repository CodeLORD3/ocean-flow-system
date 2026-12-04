DO $$
DECLARE emp uuid; staffid uuid:=gen_random_uuid(); storeid uuid:=gen_random_uuid(); le text:='nore-'||gen_random_uuid()::text; shiftid uuid:=gen_random_uuid();
 day date:=(now() AT TIME ZONE 'Europe/Stockholm')::date-10; inid uuid; utid uuid; attid uuid; payload jsonb; preview jsonb; n int; aid uuid; before_att jsonb; reqs int;
BEGIN
 BEGIN
 SELECT count(*) INTO reqs FROM public.manual_stamp_payroll_requests;
 INSERT INTO public.legal_entities(legal_entity_id,legal_name,org_nr,country,currency) VALUES(le,'Rollback nore','rollback','SE','SEK');
 INSERT INTO public.stores(id,name,city,legal_entity_id,country,currency,locale,slug) VALUES(storeid,'Rollback nore','Test',le,'SE','SEK','sv-SE',le);
 INSERT INTO public.staff(id,first_name,last_name) VALUES(staffid,'Rollback','Nore');
 SELECT id INTO emp FROM public.employees WHERE staff_id=staffid;
 INSERT INTO public.employments(employee_id,legal_entity_id,pay_type,hourly_rate,start_date) VALUES(emp,le,'hourly',160,'2026-01-01');
 INSERT INTO public.payroll_periods(legal_entity_id,period,status) VALUES(le,to_char(day+interval '1 month' - interval '15 days','YYYY-MM'),'open');
 INSERT INTO public.shifts(id,store_id,employee_id,date,start_time,end_time,break_minutes,status) VALUES(shiftid,storeid,emp,day,'09:00','17:00',30,'published');
 INSERT INTO public.time_entries(employee_id,store_id,legal_entity_id,type,occurred_at,source) VALUES(emp,storeid,le,'in',(day+time '09:00') AT TIME ZONE 'Europe/Stockholm','clock') RETURNING id INTO inid;
 INSERT INTO public.time_entries(employee_id,store_id,legal_entity_id,type,occurred_at,source) VALUES(emp,storeid,le,'ut',(day+time '17:00') AT TIME ZONE 'Europe/Stockholm','clock') RETURNING id INTO utid;
 INSERT INTO public.attestations(store_id,legal_entity_id,date,employee_id,shift_id,computed,status,basis,approved_minutes,decided_at)
  VALUES(storeid,le,day,emp,shiftid,'{"model":"delar","parts":[]}','approved','schema',450,now()) RETURNING id INTO attid;
 SELECT to_jsonb(a)-'updated_at' INTO before_att FROM public.attestations a WHERE id=attid;
 PERFORM set_config('request.jwt.claim.sub','d6283246-763f-436f-b393-1b919a264503',true);
 payload:=jsonb_build_object('employee_id',emp,'store_id',storeid,'day',day,'expected_ids',jsonb_build_array(inid,utid),'rows',jsonb_build_array(
  jsonb_build_object('id',inid,'type','in','occurred_at',(day+time '09:00') AT TIME ZONE 'Europe/Stockholm'),
  jsonb_build_object('id',utid,'type','ut','occurred_at',(day+time '18:00') AT TIME ZONE 'Europe/Stockholm')));
 preview:=public.preview_manual_stamp('day',payload,'Glömde stämpla ut');
 n:=public.save_manual_stamp('day',payload,'Glömde stämpla ut',preview->>'token');
 SET CONSTRAINTS ALL IMMEDIATE;
 IF (SELECT to_jsonb(a)-'updated_at' FROM public.attestations a WHERE id=attid) IS DISTINCT FROM before_att THEN RAISE EXCEPTION 'Attest was changed'; END IF;
 IF (SELECT count(*) FROM public.manual_stamp_payroll_requests)<>reqs THEN RAISE EXCEPTION 'Payroll recompute requested'; END IF;
 SELECT id INTO aid FROM public.manual_stamp_audit WHERE employee_id=emp AND work_day=day AND approval_status='pending';
 IF aid IS NULL THEN RAISE EXCEPTION 'Not pending approval'; END IF;
 IF (SELECT count(*) FROM public.notifications WHERE entity_type='manual_stamp' AND entity_id=aid::text AND NOT is_read)<>3 THEN RAISE EXCEPTION 'Expected 3 notices'; END IF;
 PERFORM set_config('request.jwt.claim.sub','e3a4c63f-bd28-4eeb-802b-3f2af401cc78',true);
 PERFORM public.decide_manual_stamp(aid,'approved',NULL);
 IF (SELECT approval_status||decided_by::text FROM public.manual_stamp_audit WHERE id=aid)<>'approvede3a4c63f-bd28-4eeb-802b-3f2af401cc78' THEN RAISE EXCEPTION 'Approval not registered'; END IF;
 IF (SELECT to_jsonb(a)-'updated_at' FROM public.attestations a WHERE id=attid) IS DISTINCT FROM before_att THEN RAISE EXCEPTION 'Approval changed attest'; END IF;
 IF EXISTS(SELECT 1 FROM public.payroll_lines WHERE employee_id=emp) THEN RAISE EXCEPTION 'Payroll changed'; END IF;
 IF EXISTS(SELECT 1 FROM public.notifications WHERE entity_type='manual_stamp' AND entity_id=aid::text AND (NOT is_read OR message NOT LIKE '%godkänd av Fredric Lindqvist')) THEN RAISE EXCEPTION 'Notices not closed'; END IF;
 RAISE SQLSTATE 'ZX005' USING MESSAGE='ok';
 EXCEPTION WHEN SQLSTATE 'ZX005' THEN RAISE NOTICE 'PASS; rolled back';
 END;
 IF EXISTS(SELECT 1 FROM public.legal_entities WHERE legal_entity_id=le) THEN RAISE EXCEPTION 'Rollback fixture remains'; END IF;
END $$;