-- Hjälpare för endags sjukanmälan. Bara anropade inifrån adminfunktionerna.
CREATE OR REPLACE FUNCTION public._sick_reinjury_window() RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT COALESCE((SELECT p.reinjury_window_days FROM public.absence_policies p WHERE p.legal_entity_id IS NULL LIMIT 1), 5)
$f$;

-- Karens för avslutade perioder som börjar nära den berörda dagen: ingen karens om en
-- annan period slutade inom fönstret före. Öppna perioder rörs aldrig.
CREATE OR REPLACE FUNCTION public._sick_karens_recompute(_employee_id uuid, _day date) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE _w integer := public._sick_reinjury_window();
BEGIN
  UPDATE public.sick_periods p SET karens_applied = x.k, updated_at = now()
    FROM (SELECT p2.id, NOT EXISTS (SELECT 1 FROM public.sick_periods q
                   WHERE q.employee_id = p2.employee_id AND q.id <> p2.id AND q.last_day IS NOT NULL
                     AND q.last_day < p2.first_day AND p2.first_day - q.last_day <= _w) AS k
            FROM public.sick_periods p2
           WHERE p2.employee_id = _employee_id AND p2.last_day IS NOT NULL
             AND p2.first_day >= _day AND p2.first_day - _day <= _w + 1) x
   WHERE p.id = x.id AND p.karens_applied IS DISTINCT FROM x.k;
END; $f$;

-- Lägg dagen i en sjukperiod. Returnerar perioden och om en befintlig period redan täckte dagen.
CREATE OR REPLACE FUNCTION public._sick_day_period_add(_employee_id uuid, _day date, OUT period_id uuid, OUT same_period boolean, OUT covered boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE _prev public.sick_periods; _next public.sick_periods; _sp public.sick_periods;
BEGIN
  same_period := false; covered := false;
  IF EXISTS (SELECT 1 FROM public.sick_periods WHERE employee_id = _employee_id AND last_day IS NULL AND first_day <= _day) THEN
    RAISE EXCEPTION 'Personen har en pågående sjukperiod utan slutdatum. Friskanmäl den först, den ändras inte här.';
  END IF;
  SELECT * INTO _sp FROM public.sick_periods
   WHERE employee_id = _employee_id AND last_day IS NOT NULL AND first_day <= _day AND last_day >= _day
   ORDER BY first_day DESC LIMIT 1;
  IF _sp.id IS NOT NULL THEN
    period_id := _sp.id; same_period := true; covered := true; RETURN;
  END IF;
  SELECT * INTO _prev FROM public.sick_periods
   WHERE employee_id = _employee_id AND last_day = _day - 1 ORDER BY first_day DESC LIMIT 1;
  SELECT * INTO _next FROM public.sick_periods
   WHERE employee_id = _employee_id AND last_day IS NOT NULL AND first_day = _day + 1 ORDER BY first_day LIMIT 1;
  IF _prev.id IS NOT NULL AND _next.id IS NOT NULL THEN
    DELETE FROM public.sick_periods WHERE id = _next.id;
    UPDATE public.sick_periods SET last_day = _next.last_day, updated_at = now() WHERE id = _prev.id;
    period_id := _prev.id; same_period := true;
  ELSIF _prev.id IS NOT NULL THEN
    UPDATE public.sick_periods SET last_day = _day, updated_at = now() WHERE id = _prev.id;
    period_id := _prev.id; same_period := true;
  ELSIF _next.id IS NOT NULL THEN
    UPDATE public.sick_periods SET first_day = _day, updated_at = now() WHERE id = _next.id;
    period_id := _next.id; same_period := true;
  ELSE
    INSERT INTO public.sick_periods (employee_id, first_day, last_day, karens_applied, note)
    VALUES (_employee_id, _day, _day, true, 'Sjukanmäld en dag') RETURNING id INTO period_id;
  END IF;
  PERFORM public._sick_karens_recompute(_employee_id, _day);
END; $f$;

-- Ta dagen ur sin avslutade sjukperiod, om ingen annan godkänd sjukfrånvaro täcker dagen.
CREATE OR REPLACE FUNCTION public._sick_day_period_remove(_employee_id uuid, _day date) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE _sp public.sick_periods;
BEGIN
  IF EXISTS (SELECT 1 FROM public.absence_requests r JOIN public.absence_types t ON t.id = r.absence_type_id
              WHERE r.employee_id = _employee_id AND t.is_sick AND r.status IN ('approved','auto_approved')
                AND r.start_date <= _day AND (r.end_date IS NULL OR r.end_date >= _day)) THEN
    RETURN;
  END IF;
  SELECT * INTO _sp FROM public.sick_periods
   WHERE employee_id = _employee_id AND last_day IS NOT NULL AND first_day <= _day AND last_day >= _day
   ORDER BY first_day DESC LIMIT 1;
  IF _sp.id IS NULL THEN RETURN; END IF;
  IF _sp.first_day = _day AND _sp.last_day = _day THEN
    DELETE FROM public.sick_periods WHERE id = _sp.id;
  ELSIF _sp.first_day = _day THEN
    UPDATE public.sick_periods SET first_day = _day + 1, updated_at = now() WHERE id = _sp.id;
  ELSIF _sp.last_day = _day THEN
    UPDATE public.sick_periods SET last_day = _day - 1, updated_at = now() WHERE id = _sp.id;
  ELSE
    UPDATE public.sick_periods SET last_day = _day - 1, updated_at = now() WHERE id = _sp.id;
    INSERT INTO public.sick_periods (employee_id, first_day, last_day, karens_applied, note)
    VALUES (_employee_id, _day + 1, _sp.last_day, false, 'Delad vid ångrad sjukdag');
  END IF;
  PERFORM public._sick_karens_recompute(_employee_id, _day);
END; $f$;

REVOKE ALL ON FUNCTION public._sick_reinjury_window() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._sick_karens_recompute(uuid, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._sick_day_period_add(uuid, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._sick_day_period_remove(uuid, date) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_register_sick_day(_employee_id uuid, _day date, _note text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE _t public.absence_types; _em record; _r public.absence_requests; _sp public.sick_periods;
  _add record; _hours numeric;
BEGIN
  IF NOT public.is_hr_admin() THEN RAISE EXCEPTION 'Behörighet saknas'; END IF;
  IF _employee_id IS NULL OR _day IS NULL THEN RAISE EXCEPTION 'Person och datum krävs'; END IF;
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
     status, store_id, legal_entity_id, created_by, decided_by, decided_at, decision_note)
  VALUES (_employee_id, _t.id, _day, _day, 100, NULLIF(btrim(_note),''),
     'approved', _em.store_id, _em.legal_entity_id, auth.uid(), auth.uid(), now(),
     CASE WHEN _add.covered THEN 'Sjukanmäld en dag (befintlig period)' ELSE 'Sjukanmäld en dag' END)
  RETURNING * INTO _r;

  SELECT * INTO _sp FROM public.sick_periods WHERE id = _add.period_id;
  SELECT d.hours INTO _hours FROM public.absence_days d WHERE d.request_id = _r.id AND d.date = _day;
  RETURN jsonb_build_object('ok', true, 'id', _r.id, 'day', _day, 'hours', _hours,
    'period_id', _sp.id, 'first_day', _sp.first_day, 'last_day', _sp.last_day,
    'karens_applied', _sp.karens_applied, 'same_period', _add.same_period);
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_undo_sick_day(_request_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE _r public.absence_requests; _t public.absence_types; _day date;
BEGIN
  IF NOT public.is_hr_admin() THEN RAISE EXCEPTION 'Behörighet saknas'; END IF;
  SELECT * INTO _r FROM public.absence_requests WHERE id = _request_id;
  IF _r.id IS NULL THEN RAISE EXCEPTION 'Sjukdagen hittades inte'; END IF;
  SELECT * INTO _t FROM public.absence_types WHERE id = _r.absence_type_id;
  IF NOT COALESCE(_t.is_sick, false) OR _r.status <> 'approved' OR _r.end_date IS DISTINCT FROM _r.start_date THEN
    RAISE EXCEPTION 'Bara en sjukanmälan för en enda dag kan ångras här';
  END IF;
  _day := _r.start_date;
  PERFORM pg_advisory_xact_lock(hashtext('sick_day:' || _r.employee_id::text));

  UPDATE public.absence_requests SET status = 'cancelled', cancelled_by = auth.uid(), cancelled_at = now(),
     decision_note = 'Sjukdagen ångrad', updated_at = now() WHERE id = _request_id;
  DELETE FROM public.absence_days WHERE request_id = _request_id AND is_overridden = false;
  IF _r.decision_note IS DISTINCT FROM 'Sjukanmäld en dag (befintlig period)' THEN
    PERFORM public._sick_day_period_remove(_r.employee_id, _day);
  END IF;
  RETURN jsonb_build_object('ok', true, 'id', _r.id, 'day', _day);
END; $function$;

-- Ta bort frånvaro: en endags sjukanmälan tar bara sin egen dag ur sjukperioden.
CREATE OR REPLACE FUNCTION public.admin_cancel_absence(_request_id uuid, _reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _r public.absence_requests; _t public.absence_types; _sp public.sick_periods; _was text;
BEGIN
  IF NOT public.is_hr_admin() THEN RAISE EXCEPTION 'Behörighet saknas'; END IF;
  SELECT * INTO _r FROM public.absence_requests WHERE id = _request_id;
  IF _r.id IS NULL OR _r.status NOT IN ('approved','pending') THEN RAISE EXCEPTION 'Frånvaron kan inte tas bort'; END IF;
  _was := _r.status;
  SELECT * INTO _t FROM public.absence_types WHERE id = _r.absence_type_id;
  UPDATE public.absence_requests SET status = 'cancelled', cancelled_by = auth.uid(), cancelled_at = now(),
     decision_note = COALESCE(NULLIF(_reason,''), decision_note), updated_at = now() WHERE id = _request_id;
  DELETE FROM public.absence_days WHERE request_id = _request_id AND is_overridden = false;
  IF _t.is_sick AND _was = 'approved' AND _r.decision_note LIKE 'Sjukanmäld en dag%' THEN
    IF _r.decision_note <> 'Sjukanmäld en dag (befintlig period)' THEN
      PERFORM public._sick_day_period_remove(_r.employee_id, _r.start_date);
    END IF;
  ELSIF _t.is_sick AND _was = 'approved' THEN
    SELECT * INTO _sp FROM public.sick_periods WHERE employee_id = _r.employee_id
      AND first_day <= _r.start_date AND (last_day IS NULL OR last_day >= _r.start_date)
      ORDER BY first_day DESC LIMIT 1;
    IF _sp.id IS NOT NULL THEN
      IF _sp.first_day = _r.start_date THEN DELETE FROM public.sick_periods WHERE id = _sp.id;
      ELSE UPDATE public.sick_periods SET last_day = _r.start_date - 1, updated_at = now() WHERE id = _sp.id; END IF;
    END IF;
  END IF;
  IF _t.affects_vacation_balance THEN
    PERFORM public.compute_vacation_balance(_r.employee_id, public.vacation_year_of(_r.start_date));
  END IF;
  RETURN jsonb_build_object('ok', true, 'id', _r.id, 'status', 'cancelled');
END; $function$;

-- Ändra frånvaro: en endags sjukanmälan rör sjukperioden bara när datumen ändras.
CREATE OR REPLACE FUNCTION public.admin_update_absence(_request_id uuid, _start_date date, _end_date date, _extent_pct numeric, _note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _old public.absence_requests; _r public.absence_requests; _t public.absence_types; _sp public.sick_periods; _end date;
BEGIN
  IF NOT public.is_hr_admin() THEN RAISE EXCEPTION 'Behörighet saknas'; END IF;
  SELECT * INTO _old FROM public.absence_requests WHERE id = _request_id;
  IF _old.id IS NULL OR _old.status NOT IN ('approved','pending') THEN RAISE EXCEPTION 'Frånvaron kan inte ändras'; END IF;
  SELECT * INTO _t FROM public.absence_types WHERE id = _old.absence_type_id;
  _end := CASE WHEN _end_date IS NOT NULL THEN _end_date WHEN _t.is_sick THEN NULL ELSE _start_date END;
  IF _end IS NOT NULL AND _end < _start_date THEN RAISE EXCEPTION 'Till-datum före från-datum'; END IF;
  -- En endags sjukanmälan utan angivet till-datum förblir en dag.
  IF _t.is_sick AND _old.decision_note LIKE 'Sjukanmäld en dag%' AND _end_date IS NULL THEN _end := _start_date; END IF;
  UPDATE public.absence_requests SET start_date = _start_date, date_from = _start_date, end_date = _end, date_to = _end,
     extent_pct = COALESCE(_extent_pct, extent_pct), note = NULLIF(_note,''), reason = NULLIF(_note,''), updated_at = now()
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