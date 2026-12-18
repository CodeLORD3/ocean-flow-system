-- Sjukanmälan för EN dag (admin/HR). Ingen friskanmälan behövs: start = slut = dagen.
-- Dagar i följd kopplas till samma sjukperiod (en karens). Öppna perioder ändras aldrig.
-- Rör inte pass, attest eller lön.
CREATE OR REPLACE FUNCTION public.admin_register_sick_day(_employee_id uuid, _day date, _note text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE _t public.absence_types; _em record; _r public.absence_requests;
  _prev public.sick_periods; _next public.sick_periods; _sp public.sick_periods;
  _window integer; _karens boolean; _same boolean := false; _hours numeric;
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

  SELECT store_id, legal_entity_id INTO _em FROM public.employments
   WHERE employee_id = _employee_id ORDER BY is_active DESC, start_date DESC NULLS LAST LIMIT 1;

  INSERT INTO public.absence_requests (employee_id, absence_type_id, start_date, end_date, extent_pct, note,
     status, store_id, legal_entity_id, created_by, decided_by, decided_at, decision_note)
  VALUES (_employee_id, _t.id, _day, _day, 100, NULLIF(btrim(_note),''),
     'approved', _em.store_id, _em.legal_entity_id, auth.uid(), auth.uid(), now(), 'Sjukanmäld en dag')
  RETURNING * INTO _r;

  SELECT * INTO _sp FROM public.sick_periods
   WHERE employee_id = _employee_id AND last_day IS NOT NULL AND first_day <= _day AND last_day >= _day
   ORDER BY first_day DESC LIMIT 1;
  IF _sp.id IS NOT NULL THEN
    _same := true;
  ELSE
    SELECT * INTO _prev FROM public.sick_periods
     WHERE employee_id = _employee_id AND last_day = _day - 1 ORDER BY first_day DESC LIMIT 1;
    SELECT * INTO _next FROM public.sick_periods
     WHERE employee_id = _employee_id AND last_day IS NOT NULL AND first_day = _day + 1 ORDER BY first_day LIMIT 1;
    IF _prev.id IS NOT NULL AND _next.id IS NOT NULL THEN
      DELETE FROM public.sick_periods WHERE id = _next.id;
      UPDATE public.sick_periods SET last_day = _next.last_day, updated_at = now() WHERE id = _prev.id RETURNING * INTO _sp;
      _same := true;
    ELSIF _prev.id IS NOT NULL THEN
      UPDATE public.sick_periods SET last_day = _day, updated_at = now() WHERE id = _prev.id RETURNING * INTO _sp;
      _same := true;
    ELSIF _next.id IS NOT NULL THEN
      UPDATE public.sick_periods SET first_day = _day, updated_at = now() WHERE id = _next.id RETURNING * INTO _sp;
      _same := true;
    ELSE
      SELECT COALESCE(p.reinjury_window_days, 5) INTO _window
        FROM public.absence_policies p WHERE p.legal_entity_id IS NULL LIMIT 1;
      _window := COALESCE(_window, 5);
      -- Återinsjuknande inom fönstret: ingen ny karens, men dagarna emellan räknas inte som sjuka.
      _karens := NOT EXISTS (SELECT 1 FROM public.sick_periods
         WHERE employee_id = _employee_id AND last_day IS NOT NULL AND last_day < _day AND _day - last_day <= _window);
      INSERT INTO public.sick_periods (employee_id, first_day, last_day, karens_applied, note)
      VALUES (_employee_id, _day, _day, _karens, 'Sjukanmäld en dag') RETURNING * INTO _sp;
    END IF;
  END IF;

  SELECT d.hours INTO _hours FROM public.absence_days d WHERE d.request_id = _r.id AND d.date = _day;
  RETURN jsonb_build_object('ok', true, 'id', _r.id, 'day', _day, 'hours', _hours,
    'period_id', _sp.id, 'first_day', _sp.first_day, 'last_day', _sp.last_day,
    'karens_applied', _sp.karens_applied, 'same_period', _same);
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_undo_sick_day(_request_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE _r public.absence_requests; _t public.absence_types; _sp public.sick_periods; _day date;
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

  IF NOT EXISTS (SELECT 1 FROM public.absence_requests r JOIN public.absence_types t ON t.id = r.absence_type_id
                  WHERE r.employee_id = _r.employee_id AND t.is_sick AND r.status IN ('approved','auto_approved')
                    AND r.start_date <= _day AND (r.end_date IS NULL OR r.end_date >= _day)) THEN
    SELECT * INTO _sp FROM public.sick_periods
     WHERE employee_id = _r.employee_id AND last_day IS NOT NULL AND first_day <= _day AND last_day >= _day
     ORDER BY first_day DESC LIMIT 1;
    IF _sp.id IS NOT NULL THEN
      IF _sp.first_day = _day AND _sp.last_day = _day THEN
        DELETE FROM public.sick_periods WHERE id = _sp.id;
      ELSIF _sp.first_day = _day THEN
        UPDATE public.sick_periods SET first_day = _day + 1, updated_at = now() WHERE id = _sp.id;
      ELSIF _sp.last_day = _day THEN
        UPDATE public.sick_periods SET last_day = _day - 1, updated_at = now() WHERE id = _sp.id;
      ELSE
        UPDATE public.sick_periods SET last_day = _day - 1, updated_at = now() WHERE id = _sp.id;
        INSERT INTO public.sick_periods (employee_id, first_day, last_day, karens_applied, note)
        VALUES (_r.employee_id, _day + 1, _sp.last_day, false, 'Delad vid ångrad sjukdag');
      END IF;
    END IF;
  END IF;
  RETURN jsonb_build_object('ok', true, 'id', _r.id, 'day', _day);
END; $function$;

REVOKE ALL ON FUNCTION public.admin_register_sick_day(uuid, date, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_undo_sick_day(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_register_sick_day(uuid, date, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_undo_sick_day(uuid) TO authenticated, service_role;