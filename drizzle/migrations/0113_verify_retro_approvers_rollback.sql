DO $$
DECLARE emp uuid; staffid uuid:=gen_random_uuid(); storeid uuid:=gen_random_uuid(); le text:='retro-appr-'||gen_random_uuid()::text;
 paidp uuid:=gen_random_uuid(); openp uuid:=gen_random_uuid(); payload jsonb; preview jsonb; n int; rid uuid; failed boolean; outsider uuid;
BEGIN
 BEGIN
 SELECT r.user_id INTO outsider FROM public.user_roles r WHERE r.user_id NOT IN (SELECT user_id FROM public.retro_approvers) AND r.role IN ('platform_admin','admin','company_admin') LIMIT 1;
 INSERT INTO public.legal_entities(legal_entity_id,legal_name,org_nr,country,currency) VALUES(le,'Rollback appr','rollback','SE','SEK');
 INSERT INTO public.stores(id,name,city,legal_entity_id,country,currency,locale,slug) VALUES(storeid,'Rollback appr','Test',le,'SE','SEK','sv-SE',le);
 INSERT INTO public.staff(id,first_name,last_name) VALUES(staffid,'Rollback','Appr');
 SELECT id INTO emp FROM public.employees WHERE staff_id=staffid;
 INSERT INTO public.employments(employee_id,legal_entity_id,pay_type,hourly_rate,start_date) VALUES(emp,le,'hourly',160,'2026-01-01');
 INSERT INTO public.payroll_periods(id,legal_entity_id,period,status,period_start,period_end) VALUES
  (paidp,le,'2026-09','exported','2026-08-16','2026-09-15'),(openp,le,'2026-10','open','2026-09-16','2026-10-15');
 UPDATE public.payroll_periods SET source='makrilltrade' WHERE id IN (paidp,openp);
 PERFORM set_config('request.jwt.claim.sub','d6283246-763f-436f-b393-1b919a264503',true);
 payload:=jsonb_build_object('employee_id',emp,'store_id',storeid,'day','2026-08-20','expected_ids','[]'::jsonb,'rows',jsonb_build_array(
  jsonb_build_object('type','in','occurred_at','2026-08-20T09:00:00+02:00'),jsonb_build_object('type','ut','occurred_at','2026-08-20T12:00:00+02:00')));
 preview:=public.preview_manual_stamp('day',payload,'Glömde stämpla in');
 n:=public.save_manual_stamp('day',payload,'Glömde stämpla in',preview->>'token');
 SET CONSTRAINTS ALL IMMEDIATE;
 SELECT id INTO rid FROM public.payroll_retro_adjustments WHERE employee_id=emp;
 IF (SELECT count(*) FROM public.notifications WHERE entity_type='payroll_retro' AND entity_id=rid::text AND NOT is_read AND target_page='/efterjusteringar')<>3 THEN RAISE EXCEPTION 'Expected 3 approver notifications'; END IF;
 IF outsider IS NULL THEN RAISE EXCEPTION 'No outsider found for test'; END IF;
 PERFORM set_config('request.jwt.claim.sub',outsider::text,true);
 failed:=false; BEGIN PERFORM public.decide_payroll_retro(rid,'attested',NULL); EXCEPTION WHEN OTHERS THEN failed:=SQLERRM LIKE 'Behörighet saknas%'; END;
 IF NOT failed THEN RAISE EXCEPTION 'Outsider was not stopped'; END IF;
 IF public.can_attest_retro(storeid,le) THEN RAISE EXCEPTION 'Outsider can read retros'; END IF;
 PERFORM set_config('request.jwt.claim.sub','e3a4c63f-bd28-4eeb-802b-3f2af401cc78',true);
 PERFORM public.decide_payroll_retro(rid,'attested',NULL);
 IF (SELECT status FROM public.payroll_retro_adjustments WHERE id=rid)<>'included' OR (SELECT decided_by FROM public.payroll_retro_adjustments WHERE id=rid)<>'e3a4c63f-bd28-4eeb-802b-3f2af401cc78' THEN RAISE EXCEPTION 'Fredric approval failed'; END IF;
 IF (SELECT count(*) FROM public.payroll_lines WHERE source_ref=rid::text)<>1 THEN RAISE EXCEPTION 'Not included once'; END IF;
 IF EXISTS(SELECT 1 FROM public.notifications WHERE entity_type='payroll_retro' AND entity_id=rid::text AND (NOT is_read OR message NOT LIKE '%godkänd av Fredric Lindqvist')) THEN RAISE EXCEPTION 'Notifications not closed for all'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.payroll_retro_decisions WHERE adjustment_id=rid AND decided_by='e3a4c63f-bd28-4eeb-802b-3f2af401cc78') THEN RAISE EXCEPTION 'Decision not logged'; END IF;
 RAISE SQLSTATE 'ZX004' USING MESSAGE='All assertions passed';
 EXCEPTION WHEN SQLSTATE 'ZX004' THEN RAISE NOTICE 'PASS; rolled back';
 END;
 IF EXISTS(SELECT 1 FROM public.legal_entities WHERE legal_entity_id=le) THEN RAISE EXCEPTION 'Rollback fixture remains'; END IF;
END $$;