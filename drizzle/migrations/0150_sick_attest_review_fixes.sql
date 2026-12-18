CREATE OR REPLACE FUNCTION public.sick_periods_karens_cap() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.karens_applied AND public._sick_employee_swedish(NEW.employee_id)
     AND NOT public._sick_karens_allowed(NEW.employee_id, NEW.first_day, NEW.id) THEN
    NEW.karens_applied := false;
  END IF;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public._sick_karens_recompute(_employee_id uuid, _day date)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE _w integer := public._sick_reinjury_window(); _se boolean := public._sick_employee_swedish(_employee_id);
BEGIN
  UPDATE public.sick_periods p SET karens_applied = x.k, updated_at = now()
    FROM (SELECT p2.id, (NOT EXISTS (SELECT 1 FROM public.sick_periods q
                   WHERE q.employee_id = p2.employee_id AND q.id <> p2.id AND q.last_day IS NOT NULL
                     AND q.last_day < p2.first_day AND p2.first_day - q.last_day <= _w))
                 AND (NOT _se OR public._sick_karens_allowed(p2.employee_id, p2.first_day, p2.id)) AS k
            FROM public.sick_periods p2
           WHERE p2.employee_id = _employee_id AND p2.last_day IS NOT NULL
             AND p2.first_day >= _day AND p2.first_day - _day <= _w + 1) x
   WHERE p.id = x.id AND p.karens_applied IS DISTINCT FROM x.k;
END; $function$;

-- Återinsjuknande inom fönstret: egen rad utan ny karens, så uppehållet aldrig blir sjukdagar.
CREATE OR REPLACE FUNCTION public.register_sick_period(_employee_id uuid, _first_day date, _last_day date DEFAULT NULL::date)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  _window integer;
  _prev public.sick_periods;
  _row public.sick_periods;
  _reopened boolean := false;
BEGIN
  IF NOT (public.employee_is_self(_employee_id) OR public.can_see_employee(_employee_id)
          OR public.has_role(auth.uid(),'admin') OR public.is_platform_admin(auth.uid())) THEN
    RAISE EXCEPTION 'Behörighet saknas';
  END IF;

  SELECT COALESCE(p.reinjury_window_days, 5) INTO _window
  FROM public.absence_policies p WHERE p.legal_entity_id IS NULL LIMIT 1;
  _window := COALESCE(_window, 5);

  -- pågående period?
  SELECT * INTO _prev FROM public.sick_periods
  WHERE employee_id = _employee_id AND last_day IS NULL
  ORDER BY first_day DESC LIMIT 1;

  IF _prev.id IS NOT NULL THEN
    RETURN jsonb_build_object('ok', true, 'period_id', _prev.id, 'reopened', false, 'karens_applied', _prev.karens_applied, 'note', 'pågående period');
  END IF;

  SELECT * INTO _prev FROM public.sick_periods
  WHERE employee_id = _employee_id AND last_day IS NOT NULL
    AND _first_day - last_day <= _window AND _first_day > last_day
  ORDER BY last_day DESC LIMIT 1;

  IF _prev.id IS NOT NULL AND _first_day = _prev.last_day + 1 THEN
    -- Dagen direkt efter: samma sammanhängande period.
    UPDATE public.sick_periods
      SET last_day = _last_day, reopened_count = reopened_count + 1, updated_at = now()
      WHERE id = _prev.id
      RETURNING * INTO _row;
    _reopened := true;
  ELSIF _prev.id IS NOT NULL THEN
    INSERT INTO public.sick_periods (employee_id, first_day, last_day, karens_applied, note)
    VALUES (_employee_id, _first_day, _last_day, false, 'Återinsjuknande inom ' || _window || ' dagar')
    RETURNING * INTO _row;
    _reopened := true;
  ELSE
    INSERT INTO public.sick_periods (employee_id, first_day, last_day, karens_applied)
    VALUES (_employee_id, _first_day, _last_day, true)
    RETURNING * INTO _row;
  END IF;

  RETURN jsonb_build_object(
    'ok', true, 'period_id', _row.id, 'reopened', _reopened,
    'karens_applied', _row.karens_applied,
    'first_day', _row.first_day, 'last_day', _row.last_day,
    'karens_count_12m', public.sick_karens_count_12m(_employee_id)
  );
END; $function$;

CREATE OR REPLACE FUNCTION public.decide_sick_day(_employee_id uuid, _day date, _approve boolean, _note text DEFAULT NULL) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _name text; _status text := CASE WHEN _approve THEN 'approved' ELSE 'rejected' END; _today date := (now() AT TIME ZONE 'Europe/Stockholm')::date;
BEGIN
  IF NOT public.is_retro_approver() THEN RAISE EXCEPTION 'Behörighet saknas'; END IF;
  IF _employee_id IS NULL OR _day IS NULL OR _approve IS NULL THEN RAISE EXCEPTION 'Person, dag och beslut krävs'; END IF;
  IF public.employee_is_self(_employee_id) THEN RAISE EXCEPTION 'Du kan inte attestera din egen sjukdag'; END IF;
  IF NOT public._sick_employee_swedish(_employee_id) THEN RAISE EXCEPTION 'Sjukdagsattest gäller bara svenska bolag'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.sick_periods sp WHERE sp.employee_id = _employee_id
                   AND sp.first_day <= _day AND COALESCE(sp.last_day, _today) >= _day) THEN
    RAISE EXCEPTION 'Dagen är inte en registrerad sjukdag';
  END IF;
  IF NOT _approve AND NULLIF(btrim(COALESCE(_note,'')), '') IS NULL THEN RAISE EXCEPTION 'Ange orsak när sjukdagen nekas'; END IF;
  IF EXISTS (SELECT 1 FROM public.payroll_periods pp JOIN public.employments m ON m.legal_entity_id = pp.legal_entity_id
              WHERE m.employee_id = _employee_id AND _day BETWEEN pp.period_start AND pp.period_end
                AND (pp.status NOT IN ('open','computed') OR pp.exported_at IS NOT NULL OR pp.locked_at IS NOT NULL)) THEN
    RAISE EXCEPTION 'Löneperioden är granskad, exporterad eller låst och ändras inte här';
  END IF;
  SELECT name INTO _name FROM public.retro_approvers WHERE user_id = auth.uid();
  INSERT INTO public.sick_day_attests (employee_id, day, status, note, decided_by, decided_by_name)
  VALUES (_employee_id, _day, _status, NULLIF(btrim(COALESCE(_note,'')), ''), auth.uid(), _name)
  ON CONFLICT (employee_id, day) DO UPDATE SET status = EXCLUDED.status, note = EXCLUDED.note,
    decided_by = EXCLUDED.decided_by, decided_by_name = EXCLUDED.decided_by_name, decided_at = now();
  INSERT INTO public.sick_day_attest_log (employee_id, day, status, note, decided_by, decided_by_name)
  VALUES (_employee_id, _day, _status, NULLIF(btrim(COALESCE(_note,'')), ''), auth.uid(), _name);
  RETURN jsonb_build_object('ok', true, 'status', _status, 'day', _day);
END; $$;

CREATE OR REPLACE FUNCTION public.hr_daily_checks()
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  _pol public.absence_policies;
  _r record;
  _fk integer := 0; _karens integer := 0; _las integer := 0; _vac integer := 0;
  _w integer := public._sick_reinjury_window();
  _months text[] := ARRAY['januari','februari','mars','april','maj','juni','juli','augusti','september','oktober','november','december'];
BEGIN
  SELECT * INTO _pol FROM public.absence_policies WHERE legal_entity_id IS NULL LIMIT 1;

  -- dag 15 i sjukperioden. Svenska bolag: återinsjuknande inom fönstret fortsätter dagräkningen.
  -- Övriga bolag: varje sjukperiod räknas för sig, som tidigare.
  FOR _r IN
    WITH p AS (
      SELECT sp.id, sp.employee_id, sp.first_day, sp.last_day, sp.fk_reminder_sent_at,
             public._sick_employee_swedish(sp.employee_id) AS se,
             LEAST(COALESCE(sp.last_day, current_date), current_date) AS eff_last,
             lag(COALESCE(sp.last_day, current_date)) OVER (PARTITION BY sp.employee_id ORDER BY sp.first_day) AS prev_last
        FROM public.sick_periods sp WHERE sp.first_day <= current_date),
    g AS (
      SELECT p.*, sum(CASE WHEN NOT p.se OR p.prev_last IS NULL OR p.first_day - p.prev_last > _w THEN 1 ELSE 0 END)
               OVER (PARTITION BY p.employee_id ORDER BY p.first_day) AS grp FROM p),
    d AS (SELECT DISTINCT g.employee_id, g.grp, x::date AS day FROM g, generate_series(g.first_day::timestamp, g.eff_last::timestamp, interval '1 day') x),
    n AS (SELECT d.employee_id, d.grp, d.day, row_number() OVER (PARTITION BY d.employee_id, d.grp ORDER BY d.day) AS no FROM d),
    c AS (
      SELECT g.employee_id, g.grp, (array_agg(g.id ORDER BY g.first_day))[1] AS id, min(g.first_day) AS first_day, bool_or(g.se) AS se,
             bool_or(g.fk_reminder_sent_at IS NOT NULL) AS reminded,
             bool_or(g.last_day IS NULL OR g.last_day >= current_date - 1) AS active
        FROM g GROUP BY g.employee_id, g.grp)
    SELECT c.id, c.employee_id, c.first_day, c.se,
           (SELECT n.day FROM n WHERE n.employee_id = c.employee_id AND n.grp = c.grp AND n.no = 14) AS day14
      FROM c
     WHERE NOT c.reminded AND c.active
       AND (SELECT max(n.no) FROM n WHERE n.employee_id = c.employee_id AND n.grp = c.grp) >= COALESCE(_pol.fk_report_day, 15)
  LOOP
    IF _r.se AND _r.day14 IS NOT NULL THEN
      PERFORM public.hr_notify(_r.employee_id, 'sick_day15', 'hr_warnings',
        jsonb_build_object('sick_period_id', _r.id, 'first_day', _r.first_day, 'day14', _r.day14, 'fk_deadline', _r.day14 + 7),
        'sick_day15:'||_r.id);
      UPDATE public.hr_notifications
         SET body = body || ', åtgärd senast ' || to_char(_r.day14 + 7, 'FMDD') || ' ' || _months[extract(month FROM _r.day14 + 7)::int] || ' ' || to_char(_r.day14 + 7, 'YYYY')
       WHERE dedupe_key LIKE 'sick_day15:' || _r.id || ':in_app:hr:%' AND body NOT LIKE '%åtgärd senast%';
    ELSE
      PERFORM public.hr_notify(_r.employee_id, 'sick_day15', 'hr_warnings',
        jsonb_build_object('sick_period_id', _r.id, 'first_day', _r.first_day), 'sick_day15:'||_r.id);
    END IF;
    UPDATE public.sick_periods SET fk_reminder_sent_at = now() WHERE id = _r.id;
    _fk := _fk + 1;
  END LOOP;

  -- karensvarning
  FOR _r IN
    SELECT employee_id, count(*) c FROM public.sick_periods
    WHERE karens_applied AND first_day >= current_date - interval '12 months'
    GROUP BY employee_id
    HAVING count(*) >= COALESCE(_pol.karens_warning_count, 10)
  LOOP
    PERFORM public.hr_notify(_r.employee_id, 'karens_warning', 'hr_warnings',
      jsonb_build_object('count', _r.c),
      'karens_warning:'||_r.employee_id||':'||to_char(current_date,'YYYY-MM'));
    _karens := _karens + 1;
  END LOOP;

  -- LAS-varningar (provanställning slut / visstidskonvertering) X dagar före
  FOR _r IN
    SELECT e.employee_id, e.probation_end_date d, 'las_probation' k
    FROM public.employments e
    WHERE e.is_active AND e.probation_end_date IS NOT NULL
      AND e.probation_end_date BETWEEN current_date AND current_date + COALESCE(_pol.las_warning_days_before,60)
    UNION ALL
    SELECT e.employee_id, e.conversion_date d, 'las_conversion' k
    FROM public.employments e
    WHERE e.is_active AND e.conversion_date IS NOT NULL
      AND e.conversion_date BETWEEN current_date AND current_date + COALESCE(_pol.las_warning_days_before,60)
  LOOP
    PERFORM public.hr_notify(_r.employee_id, _r.k, 'hr_warnings',
      jsonb_build_object('date', _r.d), _r.k||':'||_r.employee_id||':'||_r.d);
    _las := _las + 1;
  END LOOP;

  -- förfallande sparade semesterdagar
  FOR _r IN
    SELECT employee_id, vacation_year, saved_days, expires_at
    FROM public.vacation_balances
    WHERE saved_days > 0 AND expiry_flagged
  LOOP
    PERFORM public.hr_notify(_r.employee_id, 'vacation_expiry', 'vacation',
      jsonb_build_object('vacation_year', _r.vacation_year, 'saved_days', _r.saved_days, 'expires_at', _r.expires_at),
      'vacation_expiry:'||_r.employee_id||':'||_r.vacation_year);
    _vac := _vac + 1;
  END LOOP;

  RETURN jsonb_build_object('fk_day15', _fk, 'karens', _karens, 'las', _las, 'vacation_expiry', _vac);
END; $function$;