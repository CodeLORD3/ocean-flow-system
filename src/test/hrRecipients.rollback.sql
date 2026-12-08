-- Run through the privileged database data tool. The inner block always rolls back its fixtures.
DO $test$
DECLARE
  emp uuid := '48c34a68-e73a-4d6f-8231-927cd102638b';
  caisa uuid := 'd6283246-763f-436f-b393-1b919a264503';
  erik uuid := '14c186f5-27d6-4a54-86c2-57de858449a5';
  prefix text := 'hr-recipient-test:' || gen_random_uuid()::text;
  template text;
  n integer;
  name text;
  r public.hr_notifications;
BEGIN
  BEGIN
    SELECT concat_ws(' ', first_name, last_name) INTO name FROM public.employees WHERE id=emp;
    IF (SELECT count(*) FROM public.hr_recipients) <> 1 OR NOT EXISTS
      (SELECT 1 FROM public.hr_recipients WHERE user_id=caisa) THEN
      RAISE EXCEPTION 'Expected only Caisa in HR list';
    END IF;
    FOREACH template IN ARRAY ARRAY['sick_day15','karens_warning','vacation_expiry','las_probation','las_conversion','absence_pending'] LOOP
      n := public.hr_notify(emp,template,'hr_warnings',jsonb_build_object('absence_type','private-test'),prefix||':'||template);
      IF n <> 1 THEN RAISE EXCEPTION '% expected one notification, got %',template,n; END IF;
      SELECT * INTO r FROM public.hr_notifications WHERE dedupe_key=prefix||':'||template||':in_app:hr:'||caisa::text;
      IF r.id IS NULL OR r.user_id IS DISTINCT FROM caisa OR r.employee_id IS DISTINCT FROM emp
        OR r.channel <> 'in_app' OR r.read_at IS NOT NULL THEN
        RAISE EXCEPTION '% wrong recipient, subject, channel or unread state',template;
      END IF;
      IF r.body IS NULL OR position(name IN r.body)=0 OR r.body ~* '(sjuk|karens|vab|private-test)' THEN
        RAISE EXCEPTION '% missing name or sensitive text',template;
      END IF;
      n := public.hr_notify(emp,template,'hr_warnings','{}',prefix||':'||template);
      IF n <> 0 THEN RAISE EXCEPTION '% duplicate created',template; END IF;
    END LOOP;
    IF (SELECT count(*) FROM public.hr_notifications WHERE dedupe_key LIKE prefix||'%' AND (user_id=erik OR channel <> 'in_app')) <> 0 THEN
      RAISE EXCEPTION 'HR tasks leaked to employee or external channel';
    END IF;
    FOREACH template IN ARRAY ARRAY['absence_approved','absence_rejected'] LOOP
      PERFORM public.hr_notify(emp,template,'absence','{}',prefix||':'||template);
      IF NOT EXISTS (SELECT 1 FROM public.hr_notifications WHERE dedupe_key=prefix||':'||template||':in_app' AND user_id=erik AND employee_id=emp) THEN
        RAISE EXCEPTION '% no longer goes to employee',template;
      END IF;
    END LOOP;
    INSERT INTO public.hr_recipients(user_id) VALUES(erik);
    n := public.hr_notify(emp,'absence_pending','absence','{}',prefix||':multiple');
    IF n <> 2 OR (SELECT count(DISTINCT user_id) FROM public.hr_notifications WHERE dedupe_key LIKE prefix||':multiple:%') <> 2 THEN
      RAISE EXCEPTION 'Expected one task for each of two HR recipients';
    END IF;
    UPDATE public.hr_notifications SET read_at=now() WHERE dedupe_key=prefix||':multiple:in_app:hr:'||caisa::text;
    IF NOT EXISTS(SELECT 1 FROM public.hr_notifications WHERE dedupe_key=prefix||':multiple:in_app:hr:'||erik::text AND read_at IS NULL) THEN
      RAISE EXCEPTION 'Read marking affected another recipient';
    END IF;
    RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='rollback successful test';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN
    RAISE NOTICE 'PASS: six HR templates, two employee decisions, dedupe, privacy, two recipients and independent read state. All test writes rolled back.';
  END;
  IF EXISTS(SELECT 1 FROM public.hr_notifications WHERE dedupe_key LIKE prefix||'%') OR
    (SELECT count(*) FROM public.hr_recipients) <> 1 THEN
    RAISE EXCEPTION 'Test data remains';
  END IF;
END;
$test$;

-- Verify the recipient can read and mark her real notification under the unchanged RLS.
DO $readtest$
DECLARE n integer;
BEGIN
  BEGIN
    PERFORM set_config('request.jwt.claim.sub','d6283246-763f-436f-b393-1b919a264503',true);
    SET LOCAL ROLE authenticated;
    IF NOT EXISTS(SELECT 1 FROM public.hr_notifications WHERE
      dedupe_key='sick_day15:e90bd0b9-a3ba-4a71-ae36-e3ee8ba86662:in_app:hr:d6283246-763f-436f-b393-1b919a264503'
      AND user_id=auth.uid()) THEN
      RAISE EXCEPTION 'Caisa cannot read her real HR notification';
    END IF;
    UPDATE public.hr_notifications SET read_at=now() WHERE
      dedupe_key='sick_day15:e90bd0b9-a3ba-4a71-ae36-e3ee8ba86662:in_app:hr:d6283246-763f-436f-b393-1b919a264503'
      AND user_id=auth.uid();
    GET DIAGNOSTICS n=ROW_COUNT;
    IF n<>1 THEN RAISE EXCEPTION 'Caisa cannot mark her HR notification read'; END IF;
    RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='rollback read test';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN
    RAISE NOTICE 'PASS: Caisa reads and marks her real HR notification under authenticated RLS; read marking rolled back.';
  END;
END;
$readtest$;