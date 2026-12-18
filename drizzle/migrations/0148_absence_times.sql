ALTER TABLE public.absence_requests ADD COLUMN IF NOT EXISTS start_time time, ADD COLUMN IF NOT EXISTS end_time time;
ALTER TABLE public.absence_days ADD COLUMN IF NOT EXISTS start_time time, ADD COLUMN IF NOT EXISTS end_time time;
COMMENT ON COLUMN public.absence_requests.start_time IS 'Angivet klockslag då frånvaron började. Tomt = passets tider gäller per dag.';
COMMENT ON COLUMN public.absence_requests.end_time IS 'Angivet klockslag då frånvaron slutade.';
COMMENT ON COLUMN public.absence_days.start_time IS 'Frånvarodagens starttid: angiven tid eller passets start. Tomt = tid saknas.';
COMMENT ON COLUMN public.absence_days.end_time IS 'Frånvarodagens sluttid: angiven tid eller passets slut. Tomt = tid saknas.';

-- Gamla dagar: bara passets tider där dagen redan är kopplad till ett pass. Inget annat ändras.
ALTER TABLE public.absence_days DISABLE TRIGGER absence_days_updated_at;
UPDATE public.absence_days d SET start_time = s.start_time, end_time = s.end_time
  FROM public.shifts s
 WHERE s.id = d.shift_id AND d.start_time IS NULL AND d.end_time IS NULL;
ALTER TABLE public.absence_days ENABLE TRIGGER absence_days_updated_at;

ALTER TABLE public.absence_requests ADD CONSTRAINT absence_requests_times_pair
  CHECK ((start_time IS NULL) = (end_time IS NULL) AND (start_time IS NULL OR start_time <> end_time));

-- Timmar för angivna klockslag inom ett pass. Rasten antas ligga mitt i passet (som rastmotorn).
CREATE OR REPLACE FUNCTION public._absence_time_hours(_st time, _et time, _shift_start time, _shift_end time, _break_minutes integer)
RETURNS numeric LANGUAGE plpgsql IMMUTABLE SET search_path TO 'public' AS $function$
DECLARE ss numeric; se numeric; a numeric; b numeric; lo numeric; hi numeric; brk numeric; bl numeric; bh numeric; ov numeric;
BEGIN
  IF _st IS NULL OR _et IS NULL OR _shift_start IS NULL OR _shift_end IS NULL THEN RETURN NULL; END IF;
  ss := EXTRACT(EPOCH FROM _shift_start)/60; se := EXTRACT(EPOCH FROM _shift_end)/60;
  IF se <= ss THEN se := se + 1440; END IF;
  a := EXTRACT(EPOCH FROM _st)/60; b := EXTRACT(EPOCH FROM _et)/60;
  IF b <= a THEN b := b + 1440; END IF;
  IF b <= ss AND a + 1440 < se THEN a := a + 1440; b := b + 1440; END IF;
  lo := GREATEST(a, ss); hi := LEAST(b, se);
  IF hi <= lo THEN RETURN 0; END IF;
  brk := LEAST(GREATEST(COALESCE(_break_minutes,0),0), se - ss);
  bl := (ss + se)/2 - brk/2; bh := bl + brk;
  ov := GREATEST(0, LEAST(hi, bh) - GREATEST(lo, bl));
  RETURN ROUND((hi - lo - ov)/60.0, 2);
END $function$;
REVOKE ALL ON FUNCTION public._absence_time_hours(time, time, time, time, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public._absence_time_hours(time, time, time, time, integer) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.absence_generate_days(_request_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r RECORD; d DATE; n INTEGER := 0; s RECORD; v_last DATE;
  _explicit boolean; _pct numeric; _st time; _et time; _h numeric;
BEGIN
  SELECT * INTO r FROM public.absence_requests WHERE id = _request_id;
  IF r.id IS NULL THEN RETURN 0; END IF;
  v_last := COALESCE(r.end_date, r.start_date);
  _explicit := r.start_time IS NOT NULL AND r.end_time IS NOT NULL;
  _pct := COALESCE(r.extent_pct,100);
  DELETE FROM public.absence_days WHERE request_id = _request_id AND is_overridden = false;
  d := r.start_date;
  WHILE d <= v_last LOOP
    SELECT sh.id AS shift_id, sh.start_time, sh.end_time, sh.break_minutes,
      (EXTRACT(EPOCH FROM ((d + CASE WHEN sh.end_time <= sh.start_time THEN 1 ELSE 0 END) + sh.end_time - (d + sh.start_time)))/3600.0) - COALESCE(sh.break_minutes,0)/60.0 AS shift_hours
      INTO s FROM public.shifts sh WHERE sh.employee_id = r.employee_id AND sh.date = d ORDER BY sh.start_time LIMIT 1;
    IF _explicit AND (v_last = r.start_date OR s.shift_id IS NULL) THEN
      -- Angivna klockslag: en enda dag, eller dag utan pass.
      _st := r.start_time; _et := r.end_time;
      IF s.shift_id IS NULL THEN _h := NULL;
      ELSIF _st = s.start_time AND _et = s.end_time THEN _h := ROUND(s.shift_hours * _pct/100.0, 2);
      ELSE _h := NULLIF(public._absence_time_hours(_st, _et, s.start_time, s.end_time, s.break_minutes::integer), 0);
      END IF;
    ELSIF s.shift_id IS NOT NULL THEN
      _st := s.start_time; _et := s.end_time; _h := ROUND(s.shift_hours * _pct/100.0, 2);
    ELSE
      _st := NULL; _et := NULL; _h := NULL;
    END IF;
    INSERT INTO public.absence_days (request_id, employee_id, date, extent_pct, shift_id, hours, start_time, end_time)
    VALUES (_request_id, r.employee_id, d, _pct, s.shift_id, _h, _st, _et)
    ON CONFLICT (request_id,date) DO NOTHING;
    n := n + 1; d := d + 1;
  END LOOP;
  RETURN n;
END; $function$;

DROP TRIGGER IF EXISTS absence_requests_sync_days_trg ON public.absence_requests;
CREATE TRIGGER absence_requests_sync_days_trg AFTER INSERT OR UPDATE OF start_date, end_date, extent_pct, employee_id, start_time, end_time
  ON public.absence_requests FOR EACH ROW EXECUTE FUNCTION public.absence_requests_sync_days();

-- Registrera frånvaro (admin): med valfria klockslag.
DROP FUNCTION IF EXISTS public.admin_register_absence(uuid, uuid, date, date, numeric, text, text);
CREATE FUNCTION public.admin_register_absence(_employee_id uuid, _absence_type_id uuid, _start_date date, _end_date date DEFAULT NULL::date, _extent_pct numeric DEFAULT 100, _note text DEFAULT NULL::text, _conflict_action text DEFAULT 'keep'::text, _start_time time DEFAULT NULL, _end_time time DEFAULT NULL)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _t public.absence_types; _em record; _r public.absence_requests; _end date;
  _shift_ids uuid[]; _resolved int := 0; _sick jsonb; _bal public.vacation_balances;
BEGIN
  IF NOT public.is_hr_admin() THEN RAISE EXCEPTION 'Behörighet saknas'; END IF;
  IF _conflict_action NOT IN ('keep','open_shift','cancel_shift') THEN RAISE EXCEPTION 'Ogiltigt val för pass'; END IF;
  IF (_start_time IS NULL) <> (_end_time IS NULL) THEN RAISE EXCEPTION 'Ange både starttid och sluttid'; END IF;
  IF _start_time IS NOT NULL AND _start_time = _end_time THEN RAISE EXCEPTION 'Sluttid måste skilja sig från starttid'; END IF;
  SELECT * INTO _t FROM public.absence_types WHERE id = _absence_type_id AND is_active;
  IF _t.id IS NULL THEN RAISE EXCEPTION 'Okänd frånvarotyp'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.employees WHERE id = _employee_id) THEN RAISE EXCEPTION 'Okänd anställd'; END IF;
  _end := CASE WHEN _end_date IS NOT NULL THEN _end_date WHEN _t.is_sick THEN NULL ELSE _start_date END;
  IF _end IS NOT NULL AND _end < _start_date THEN RAISE EXCEPTION 'Till-datum före från-datum'; END IF;
  SELECT store_id, legal_entity_id INTO _em FROM public.employments
   WHERE employee_id = _employee_id ORDER BY is_active DESC, start_date DESC NULLS LAST LIMIT 1;

  INSERT INTO public.absence_requests (employee_id, absence_type_id, start_date, end_date, extent_pct, note,
     status, store_id, legal_entity_id, created_by, decided_by, decided_at, decision_note, start_time, end_time)
  VALUES (_employee_id, _absence_type_id, _start_date, _end, COALESCE(_extent_pct,100), NULLIF(_note,''),
     'approved', _em.store_id, _em.legal_entity_id, auth.uid(), auth.uid(), now(), 'Registrerad av admin', _start_time, _end_time)
  RETURNING * INTO _r;

  SELECT array_agg(s.id) INTO _shift_ids FROM public.shifts s
   WHERE s.employee_id = _employee_id AND s.status = 'published'
     AND s.date BETWEEN _start_date AND COALESCE(_end, _start_date);
  IF _shift_ids IS NOT NULL AND _conflict_action = 'open_shift' THEN
    UPDATE public.shifts SET employee_id = NULL, updated_by = auth.uid(), updated_at = now() WHERE id = ANY(_shift_ids);
  ELSIF _shift_ids IS NOT NULL AND _conflict_action = 'cancel_shift' THEN
    UPDATE public.shifts SET status = 'cancelled', updated_by = auth.uid(), updated_at = now() WHERE id = ANY(_shift_ids);
  END IF;

  IF _t.is_sick THEN _sick := public.register_sick_period(_employee_id, _start_date, _end); END IF;

  WITH upd AS (
    UPDATE public.attestations a SET status = 'approved', basis = 'justerad', decided_by = auth.uid(), decided_at = now(),
      computed = COALESCE(a.computed,'{}'::jsonb) || jsonb_build_object('auto_resolved_by_absence', _r.id, 'absence_type', _t.code, 'auto_resolved_at', now()),
      updated_at = now()
    WHERE a.employee_id = _employee_id AND a.deviation_type = 'missat_pass' AND a.status = 'flagged'
      AND a.date BETWEEN _start_date AND COALESCE(_end, _start_date)
    RETURNING 1) SELECT count(*)::int INTO _resolved FROM upd;

  IF _t.affects_vacation_balance THEN
    _bal := public.compute_vacation_balance(_employee_id, public.vacation_year_of(_start_date));
  END IF;
  RETURN jsonb_build_object('ok', true, 'id', _r.id, 'conflicting_shifts', COALESCE(array_length(_shift_ids,1),0),
    'conflict_action', _conflict_action, 'attestations_resolved', _resolved, 'sick', _sick,
    'vacation_balance', CASE WHEN _bal.id IS NULL THEN NULL ELSE to_jsonb(_bal) END);
END; $function$;
REVOKE ALL ON FUNCTION public.admin_register_absence(uuid, uuid, date, date, numeric, text, text, time, time) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_register_absence(uuid, uuid, date, date, numeric, text, text, time, time) TO authenticated, service_role;

-- Sjukanmäl dag: med valfria klockslag.
DROP FUNCTION IF EXISTS public.admin_register_sick_day(uuid, date, text);
CREATE FUNCTION public.admin_register_sick_day(_employee_id uuid, _day date, _note text DEFAULT NULL::text, _start_time time DEFAULT NULL, _end_time time DEFAULT NULL)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _t public.absence_types; _em record; _r public.absence_requests; _sp public.sick_periods;
  _add record; _d public.absence_days;
BEGIN
  IF NOT public.is_hr_admin() THEN RAISE EXCEPTION 'Behörighet saknas'; END IF;
  IF _employee_id IS NULL OR _day IS NULL THEN RAISE EXCEPTION 'Person och datum krävs'; END IF;
  IF (_start_time IS NULL) <> (_end_time IS NULL) THEN RAISE EXCEPTION 'Ange både starttid och sluttid'; END IF;
  IF _start_time IS NOT NULL AND _start_time = _end_time THEN RAISE EXCEPTION 'Sluttid måste skilja sig från starttid'; END IF;
  SELECT * INTO _t FROM public.absence_types WHERE is_sick AND is_active ORDER BY sort_order, code LIMIT 1;
  IF _t.id IS NULL THEN RAISE EXCEPTION 'Frånvarotypen Sjuk saknas'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.employees WHERE id = _employee_id) THEN RAISE EXCEPTION 'Okänd anställd'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('sick_day:' || _employee_id::text));

  IF EXISTS (SELECT 1 FROM public.sick_periods WHERE employee_id = _employee_id AND last_day IS NULL AND first_day <= _day) THEN
    RAISE EXCEPTION 'Personen har en pågående sjukperiod utan slutdatum. Friskanmäl den först, den ändras inte här.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.absence_requests r JOIN public.absence_types t ON t.id = r.absence_type_id
              WHERE r.employee_id = _employee_id AND t.is_sick AND r.status IN ('approved','auto_approved')
                AND r.start_date <= _day AND (r.end_date IS NULL OR r.end_date >= _day)) THEN
    RAISE EXCEPTION 'Personen är redan sjukanmäld den dagen';
  END IF;

  SELECT * INTO _add FROM public._sick_day_period_add(_employee_id, _day);

  SELECT store_id, legal_entity_id INTO _em FROM public.employments
   WHERE employee_id = _employee_id ORDER BY is_active DESC, start_date DESC NULLS LAST LIMIT 1;
  -- Markören "befintlig period" gör att ångra inte rör en period som anmälan aldrig ändrade.
  INSERT INTO public.absence_requests (employee_id, absence_type_id, start_date, end_date, extent_pct, note,
     status, store_id, legal_entity_id, created_by, decided_by, decided_at, decision_note, start_time, end_time)
  VALUES (_employee_id, _t.id, _day, _day, 100, NULLIF(btrim(_note),''),
     'approved', _em.store_id, _em.legal_entity_id, auth.uid(), auth.uid(), now(),
     CASE WHEN _add.covered THEN 'Sjukanmäld en dag (befintlig period)' ELSE 'Sjukanmäld en dag' END, _start_time, _end_time)
  RETURNING * INTO _r;

  SELECT * INTO _sp FROM public.sick_periods WHERE id = _add.period_id;
  SELECT * INTO _d FROM public.absence_days d WHERE d.request_id = _r.id AND d.date = _day;
  RETURN jsonb_build_object('ok', true, 'id', _r.id, 'day', _day, 'hours', _d.hours,
    'start_time', _d.start_time, 'end_time', _d.end_time,
    'period_id', _sp.id, 'first_day', _sp.first_day, 'last_day', _sp.last_day,
    'karens_applied', _sp.karens_applied, 'same_period', _add.same_period);
END; $function$;
REVOKE ALL ON FUNCTION public.admin_register_sick_day(uuid, date, text, time, time) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_register_sick_day(uuid, date, text, time, time) TO authenticated, service_role;

-- Ändra frånvaro (admin): klockslag kan ändras, utelämnade tider behålls.
DROP FUNCTION IF EXISTS public.admin_update_absence(uuid, date, date, numeric, text);
CREATE FUNCTION public.admin_update_absence(_request_id uuid, _start_date date, _end_date date, _extent_pct numeric, _note text DEFAULT NULL::text, _start_time time DEFAULT NULL, _end_time time DEFAULT NULL)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _old public.absence_requests; _r public.absence_requests; _t public.absence_types; _sp public.sick_periods; _end date;
BEGIN
  IF NOT public.is_hr_admin() THEN RAISE EXCEPTION 'Behörighet saknas'; END IF;
  IF (_start_time IS NULL) <> (_end_time IS NULL) THEN RAISE EXCEPTION 'Ange både starttid och sluttid'; END IF;
  IF _start_time IS NOT NULL AND _start_time = _end_time THEN RAISE EXCEPTION 'Sluttid måste skilja sig från starttid'; END IF;
  SELECT * INTO _old FROM public.absence_requests WHERE id = _request_id;
  IF _old.id IS NULL OR _old.status NOT IN ('approved','pending') THEN RAISE EXCEPTION 'Frånvaron kan inte ändras'; END IF;
  SELECT * INTO _t FROM public.absence_types WHERE id = _old.absence_type_id;
  _end := CASE WHEN _end_date IS NOT NULL THEN _end_date WHEN _t.is_sick THEN NULL ELSE _start_date END;
  IF _end IS NOT NULL AND _end < _start_date THEN RAISE EXCEPTION 'Till-datum före från-datum'; END IF;
  -- En endags sjukanmälan utan angivet till-datum förblir en dag.
  IF _t.is_sick AND _old.decision_note LIKE 'Sjukanmäld en dag%' AND _end_date IS NULL THEN _end := _start_date; END IF;
  UPDATE public.absence_requests SET start_date = _start_date, date_from = _start_date, end_date = _end, date_to = _end,
     extent_pct = COALESCE(_extent_pct, extent_pct), note = NULLIF(_note,''), reason = NULLIF(_note,''),
     start_time = COALESCE(_start_time, start_time), end_time = COALESCE(_end_time, end_time), updated_at = now()
   WHERE id = _request_id RETURNING * INTO _r;
  IF _t.is_sick AND _r.status = 'approved' AND _old.decision_note LIKE 'Sjukanmäld en dag%' THEN
    IF _start_date <> _old.start_date OR _end IS DISTINCT FROM _old.end_date THEN
      IF _old.decision_note <> 'Sjukanmäld en dag (befintlig period)' THEN
        PERFORM public._sick_day_period_remove(_r.employee_id, _old.start_date);
      END IF;
      IF _end = _start_date THEN
        PERFORM public._sick_day_period_add(_r.employee_id, _start_date);
        UPDATE public.absence_requests SET decision_note = 'Sjukanmäld en dag' WHERE id = _request_id;
      ELSE
        PERFORM public.register_sick_period(_r.employee_id, _start_date, _end);
        UPDATE public.absence_requests SET decision_note = 'Registrerad av admin' WHERE id = _request_id;
      END IF;
    END IF;
  ELSIF _t.is_sick AND _r.status = 'approved' THEN
    SELECT * INTO _sp FROM public.sick_periods WHERE employee_id = _r.employee_id
      AND first_day <= _old.start_date AND (last_day IS NULL OR last_day >= _old.start_date)
      ORDER BY first_day DESC LIMIT 1;
    IF _sp.id IS NOT NULL THEN
      UPDATE public.sick_periods SET first_day = CASE WHEN _sp.first_day = _old.start_date THEN _start_date ELSE first_day END,
        last_day = _end, updated_at = now() WHERE id = _sp.id;
    ELSE
      PERFORM public.register_sick_period(_r.employee_id, _start_date, _end);
    END IF;
  END IF;
  IF _t.affects_vacation_balance THEN
    PERFORM public.compute_vacation_balance(_r.employee_id, public.vacation_year_of(_old.start_date));
    IF public.vacation_year_of(_start_date) <> public.vacation_year_of(_old.start_date) THEN
      PERFORM public.compute_vacation_balance(_r.employee_id, public.vacation_year_of(_start_date));
    END IF;
  END IF;
  RETURN jsonb_build_object('ok', true, 'id', _r.id);
END; $function$;
REVOKE ALL ON FUNCTION public.admin_update_absence(uuid, date, date, numeric, text, time, time) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_absence(uuid, date, date, numeric, text, time, time) TO authenticated, service_role;

-- Frånvaro från passdialogen: klockslag följer med, annars passets egna tider.
DROP FUNCTION IF EXISTS public.admin_schedule_absence(uuid, text, date, date, uuid, numeric, text, time, time, text, uuid, text);
CREATE FUNCTION public.admin_schedule_absence(_employee_id uuid, _kind text, _start_date date, _end_date date DEFAULT NULL::date, _absence_type_id uuid DEFAULT NULL::uuid, _extent_pct numeric DEFAULT 100, _note text DEFAULT NULL::text, _from_time time without time zone DEFAULT '00:00:00'::time without time zone, _to_time time without time zone DEFAULT '23:59:00'::time without time zone, _conflict_action text DEFAULT 'keep'::text, _shift_id uuid DEFAULT NULL::uuid, _shift_action text DEFAULT NULL::text, _absence_start_time time DEFAULT NULL, _absence_end_time time DEFAULT NULL)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _s public.shifts; _end date; _d date; _n int := 0; _ids uuid[]; _res jsonb;
BEGIN
  IF NOT public.is_hr_admin() THEN RAISE EXCEPTION 'Behörighet saknas'; END IF;
  IF _kind NOT IN ('absence','unavailable') THEN RAISE EXCEPTION 'Ogiltig typ'; END IF;
  IF _conflict_action NOT IN ('keep','open_shift','cancel_shift') THEN RAISE EXCEPTION 'Ogiltigt val för pass'; END IF;

  -- Befintligt pass som byter typ: passet hanteras först, i samma transaktion.
  IF _shift_id IS NOT NULL THEN
    IF _shift_action NOT IN ('open_shift','cancel_shift') THEN RAISE EXCEPTION 'Välj vad som ska hända med passet'; END IF;
    SELECT * INTO _s FROM public.shifts WHERE id = _shift_id FOR UPDATE;
    IF _s.id IS NULL THEN RAISE EXCEPTION 'Passet finns inte'; END IF;
    IF _s.employee_id IS DISTINCT FROM _employee_id THEN RAISE EXCEPTION 'Passet hör inte till personen'; END IF;
    IF _shift_action = 'open_shift' THEN
      UPDATE public.shifts SET employee_id = NULL, updated_by = auth.uid(), updated_at = now() WHERE id = _shift_id;
    ELSE
      UPDATE public.shifts SET status = 'cancelled', updated_by = auth.uid(), updated_at = now() WHERE id = _shift_id;
    END IF;
  END IF;

  IF _kind = 'absence' THEN
    IF _absence_type_id IS NULL THEN RAISE EXCEPTION 'Välj orsak'; END IF;
    -- Utan angivna klockslag gäller det bytta passets tider (passet är redan öppnat eller avbokat här).
    _res := public.admin_register_absence(_employee_id, _absence_type_id, _start_date, _end_date, _extent_pct, _note, _conflict_action,
      COALESCE(_absence_start_time, CASE WHEN _absence_end_time IS NULL THEN _s.start_time END),
      COALESCE(_absence_end_time, CASE WHEN _absence_start_time IS NULL THEN _s.end_time END));
    RETURN _res || jsonb_build_object('shift_action', _shift_action);
  END IF;

  _end := COALESCE(_end_date, _start_date);
  IF _end < _start_date THEN RAISE EXCEPTION 'Till-datum före från-datum'; END IF;
  IF _end > _start_date + 366 THEN RAISE EXCEPTION 'Perioden är för lång'; END IF;
  IF _from_time >= _to_time THEN RAISE EXCEPTION 'Sluttid måste vara efter starttid'; END IF;
  _d := _start_date;
  WHILE _d <= _end LOOP
    INSERT INTO public.availability (employee_id, date, weekday, from_time, to_time, type, note, created_by)
    VALUES (_employee_id, _d, NULL, _from_time, _to_time, 'otillganglig', NULLIF(_note,''), auth.uid());
    _n := _n + 1; _d := _d + 1;
  END LOOP;

  SELECT array_agg(id) INTO _ids FROM public.shifts
   WHERE employee_id = _employee_id AND status = 'published' AND date BETWEEN _start_date AND _end;
  IF _ids IS NOT NULL AND _conflict_action = 'open_shift' THEN
    UPDATE public.shifts SET employee_id = NULL, updated_by = auth.uid(), updated_at = now() WHERE id = ANY(_ids);
  ELSIF _ids IS NOT NULL AND _conflict_action = 'cancel_shift' THEN
    UPDATE public.shifts SET status = 'cancelled', updated_by = auth.uid(), updated_at = now() WHERE id = ANY(_ids);
  END IF;
  RETURN jsonb_build_object('ok', true, 'days', _n, 'conflicting_shifts', COALESCE(array_length(_ids,1),0),
    'conflict_action', _conflict_action, 'shift_action', _shift_action);
END $function$;
REVOKE ALL ON FUNCTION public.admin_schedule_absence(uuid, text, date, date, uuid, numeric, text, time, time, text, uuid, text, time, time) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_schedule_absence(uuid, text, date, date, uuid, numeric, text, time, time, text, uuid, text, time, time) TO authenticated, service_role;