ALTER TABLE public.sick_periods
  ADD COLUMN IF NOT EXISTS medical_cert_received_at timestamptz,
  ADD COLUMN IF NOT EXISTS medical_cert_received_by uuid;

CREATE TABLE public.sick_day_attests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  day date NOT NULL,
  status text NOT NULL CHECK (status IN ('approved','rejected')),
  note text,
  decided_by uuid NOT NULL,
  decided_by_name text,
  decided_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (employee_id, day)
);
CREATE INDEX sick_day_attests_day_idx ON public.sick_day_attests (day);
GRANT SELECT ON public.sick_day_attests TO authenticated;
GRANT ALL ON public.sick_day_attests TO service_role;
ALTER TABLE public.sick_day_attests ENABLE ROW LEVEL SECURITY;
CREATE POLICY sick_day_attests_select ON public.sick_day_attests FOR SELECT TO authenticated
  USING (public.is_hr_admin() OR public.is_retro_approver());

CREATE TABLE public.sick_day_attest_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  day date NOT NULL,
  status text NOT NULL,
  note text,
  decided_by uuid NOT NULL,
  decided_by_name text,
  decided_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sick_day_attest_log_emp_day_idx ON public.sick_day_attest_log (employee_id, day);
GRANT SELECT ON public.sick_day_attest_log TO authenticated;
GRANT ALL ON public.sick_day_attest_log TO service_role;
ALTER TABLE public.sick_day_attest_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY sick_day_attest_log_select ON public.sick_day_attest_log FOR SELECT TO authenticated
  USING (public.is_hr_admin() OR public.is_retro_approver());

CREATE TABLE public.employee_sick_protection (
  employee_id uuid PRIMARY KEY REFERENCES public.employees(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('allmant','sarskilt')),
  note text,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.employee_sick_protection TO authenticated;
GRANT ALL ON public.employee_sick_protection TO service_role;
ALTER TABLE public.employee_sick_protection ENABLE ROW LEVEL SECURITY;
CREATE POLICY employee_sick_protection_select ON public.employee_sick_protection FOR SELECT TO authenticated
  USING (public.is_hr_admin() OR public.is_retro_approver());

-- Svensk anställd: senaste anställningens bolag ligger i Sverige.
CREATE FUNCTION public._sick_employee_swedish(_employee_id uuid) RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT COALESCE((SELECT le.country = 'SE' FROM public.employments m
     JOIN public.legal_entities le ON le.legal_entity_id = m.legal_entity_id
    WHERE m.employee_id = _employee_id ORDER BY m.is_active DESC, m.start_date DESC NULLS LAST LIMIT 1), false)
$$;
REVOKE ALL ON FUNCTION public._sick_employee_swedish(uuid) FROM PUBLIC, anon, authenticated;

-- Högst tio karensavdrag per tolv månader.
CREATE FUNCTION public._sick_karens_allowed(_employee_id uuid, _first_day date, _skip uuid) RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT count(*) < 10 FROM public.sick_periods
   WHERE employee_id = _employee_id AND karens_applied AND id IS DISTINCT FROM _skip
     AND first_day > (_first_day - interval '12 months')::date AND first_day < _first_day
$$;
REVOKE ALL ON FUNCTION public._sick_karens_allowed(uuid, date, uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.sick_periods_karens_cap() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.karens_applied AND NOT public._sick_karens_allowed(NEW.employee_id, NEW.first_day, NEW.id) THEN
    NEW.karens_applied := false;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER sick_periods_karens_cap_trg BEFORE INSERT ON public.sick_periods
  FOR EACH ROW EXECUTE FUNCTION public.sick_periods_karens_cap();

CREATE OR REPLACE FUNCTION public._sick_karens_recompute(_employee_id uuid, _day date)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE _w integer := public._sick_reinjury_window();
BEGIN
  UPDATE public.sick_periods p SET karens_applied = x.k, updated_at = now()
    FROM (SELECT p2.id, (NOT EXISTS (SELECT 1 FROM public.sick_periods q
                   WHERE q.employee_id = p2.employee_id AND q.id <> p2.id AND q.last_day IS NOT NULL
                     AND q.last_day < p2.first_day AND p2.first_day - q.last_day <= _w))
                 AND public._sick_karens_allowed(p2.employee_id, p2.first_day, p2.id) AS k
            FROM public.sick_periods p2
           WHERE p2.employee_id = _employee_id AND p2.last_day IS NOT NULL
             AND p2.first_day >= _day AND p2.first_day - _day <= _w + 1) x
   WHERE p.id = x.id AND p.karens_applied IS DISTINCT FROM x.k;
END; $function$;

-- Underlag till attestlistan och översikten. Bara admin/HR och godkännarna.
CREATE FUNCTION public.sick_attest_data(_from date) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _ids uuid[]; _today date := (now() AT TIME ZONE 'Europe/Stockholm')::date;
BEGIN
  IF NOT (public.is_hr_admin() OR public.is_retro_approver()) THEN RAISE EXCEPTION 'Behörighet saknas'; END IF;
  IF _from IS NULL THEN RAISE EXCEPTION 'Från-datum krävs'; END IF;
  SELECT array_agg(DISTINCT sp.employee_id) INTO _ids FROM public.sick_periods sp
   WHERE COALESCE(sp.last_day, _today) >= _from AND public._sick_employee_swedish(sp.employee_id);
  _ids := COALESCE(_ids, '{}');
  RETURN jsonb_build_object(
    'today', _today,
    'can_decide', public.is_retro_approver(),
    'employees', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', e.id, 'name', btrim(concat_ws(' ', e.first_name, e.last_name)),
        'is_self', public.employee_is_self(e.id))) FROM public.employees e WHERE e.id = ANY(_ids)), '[]'::jsonb),
    'periods', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', sp.id, 'employee_id', sp.employee_id, 'first_day', sp.first_day,
        'last_day', sp.last_day, 'medical_cert_received_at', sp.medical_cert_received_at) ORDER BY sp.first_day)
        FROM public.sick_periods sp WHERE sp.employee_id = ANY(_ids)), '[]'::jsonb),
    'days', COALESCE((SELECT jsonb_agg(jsonb_build_object('employee_id', d.employee_id, 'date', d.date, 'hours', d.hours,
        'start_time', d.start_time, 'end_time', d.end_time))
        FROM public.absence_days d JOIN public.absence_requests r ON r.id = d.request_id
        JOIN public.absence_types t ON t.id = r.absence_type_id
        WHERE t.is_sick AND r.status IN ('approved','auto_approved') AND d.date >= _from AND d.employee_id = ANY(_ids)), '[]'::jsonb),
    'shifts', COALESCE((SELECT jsonb_agg(jsonb_build_object('employee_id', s.employee_id, 'date', s.date, 'start_time', s.start_time,
        'end_time', s.end_time, 'break_minutes', s.break_minutes) ORDER BY s.date, s.start_time)
        FROM public.shifts s WHERE s.status = 'published' AND s.date >= _from AND s.date <= _today + 60 AND s.employee_id = ANY(_ids)), '[]'::jsonb),
    'decisions', COALESCE((SELECT jsonb_agg(jsonb_build_object('employee_id', a.employee_id, 'day', a.day, 'status', a.status,
        'note', a.note, 'decided_by_name', a.decided_by_name, 'decided_at', a.decided_at))
        FROM public.sick_day_attests a WHERE a.day >= _from AND a.employee_id = ANY(_ids)), '[]'::jsonb),
    'protection', COALESCE((SELECT jsonb_agg(jsonb_build_object('employee_id', x.employee_id, 'kind', x.kind, 'note', x.note))
        FROM public.employee_sick_protection x WHERE x.employee_id = ANY(_ids)), '[]'::jsonb));
END; $$;
REVOKE ALL ON FUNCTION public.sick_attest_data(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sick_attest_data(date) TO authenticated, service_role;

-- Beslut per sjukdag. Bara godkännarna, aldrig egen sjukdag, aldrig exporterad eller låst period.
CREATE FUNCTION public.decide_sick_day(_employee_id uuid, _day date, _approve boolean, _note text DEFAULT NULL) RETURNS jsonb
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
                AND (pp.status = 'exported' OR pp.locked_at IS NOT NULL)) THEN
    RAISE EXCEPTION 'Löneperioden är exporterad eller låst och ändras inte här';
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
REVOKE ALL ON FUNCTION public.decide_sick_day(uuid, date, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.decide_sick_day(uuid, date, boolean, text) TO authenticated, service_role;

CREATE FUNCTION public.set_sick_medical_cert(_period_id uuid, _received boolean) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT (public.is_hr_admin() OR public.is_retro_approver()) THEN RAISE EXCEPTION 'Behörighet saknas'; END IF;
  UPDATE public.sick_periods SET medical_cert_received_at = CASE WHEN _received THEN now() END,
     medical_cert_received_by = CASE WHEN _received THEN auth.uid() END, updated_at = now()
   WHERE id = _period_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sjukperioden finns inte'; END IF;
  RETURN jsonb_build_object('ok', true, 'received', _received);
END; $$;
REVOKE ALL ON FUNCTION public.set_sick_medical_cert(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_sick_medical_cert(uuid, boolean) TO authenticated, service_role;

CREATE FUNCTION public.set_sick_protection(_employee_id uuid, _kind text, _note text DEFAULT NULL) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.is_hr_admin() THEN RAISE EXCEPTION 'Behörighet saknas'; END IF;
  IF _kind IS NULL OR _kind = '' THEN
    DELETE FROM public.employee_sick_protection WHERE employee_id = _employee_id;
  ELSIF _kind IN ('allmant','sarskilt') THEN
    INSERT INTO public.employee_sick_protection (employee_id, kind, note, updated_by)
    VALUES (_employee_id, _kind, NULLIF(btrim(COALESCE(_note,'')), ''), auth.uid())
    ON CONFLICT (employee_id) DO UPDATE SET kind = EXCLUDED.kind, note = EXCLUDED.note, updated_by = EXCLUDED.updated_by, updated_at = now();
  ELSE RAISE EXCEPTION 'Ogiltigt val';
  END IF;
  RETURN jsonb_build_object('ok', true, 'kind', NULLIF(_kind, ''));
END; $$;
REVOKE ALL ON FUNCTION public.set_sick_protection(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_sick_protection(uuid, text, text) TO authenticated, service_role;

-- Daglig HR-kontroll: dag 15 räknas på hela sjukperioden, med sista dag för åtgärd.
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

  -- dag 15 i sjukperioden (återinsjuknande inom fönstret fortsätter dagräkningen)
  FOR _r IN
    WITH p AS (
      SELECT sp.id, sp.employee_id, sp.first_day, sp.last_day, sp.fk_reminder_sent_at,
             LEAST(COALESCE(sp.last_day, current_date), current_date) AS eff_last,
             lag(COALESCE(sp.last_day, current_date)) OVER (PARTITION BY sp.employee_id ORDER BY sp.first_day) AS prev_last
        FROM public.sick_periods sp WHERE sp.first_day <= current_date),
    g AS (
      SELECT p.*, sum(CASE WHEN p.prev_last IS NULL OR p.first_day - p.prev_last > _w THEN 1 ELSE 0 END)
               OVER (PARTITION BY p.employee_id ORDER BY p.first_day) AS grp FROM p),
    d AS (SELECT DISTINCT g.employee_id, g.grp, x::date AS day FROM g, generate_series(g.first_day::timestamp, g.eff_last::timestamp, interval '1 day') x),
    n AS (SELECT d.employee_id, d.grp, d.day, row_number() OVER (PARTITION BY d.employee_id, d.grp ORDER BY d.day) AS no FROM d),
    c AS (
      SELECT g.employee_id, g.grp, (array_agg(g.id ORDER BY g.first_day))[1] AS id, min(g.first_day) AS first_day,
             bool_or(g.fk_reminder_sent_at IS NOT NULL) AS reminded,
             bool_or(g.last_day IS NULL OR g.last_day >= current_date - 1) AS active
        FROM g GROUP BY g.employee_id, g.grp)
    SELECT c.id, c.employee_id, c.first_day,
           (SELECT n.day FROM n WHERE n.employee_id = c.employee_id AND n.grp = c.grp AND n.no = 14) AS day14
      FROM c
     WHERE NOT c.reminded AND c.active
       AND (SELECT max(n.no) FROM n WHERE n.employee_id = c.employee_id AND n.grp = c.grp) >= COALESCE(_pol.fk_report_day, 15)
  LOOP
    PERFORM public.hr_notify(_r.employee_id, 'sick_day15', 'hr_warnings',
      jsonb_build_object('sick_period_id', _r.id, 'first_day', _r.first_day, 'day14', _r.day14, 'fk_deadline', _r.day14 + 7),
      'sick_day15:'||_r.id);
    IF _r.day14 IS NOT NULL THEN
      UPDATE public.hr_notifications
         SET body = body || ', åtgärd senast ' || to_char(_r.day14 + 7, 'FMDD') || ' ' || _months[extract(month FROM _r.day14 + 7)::int] || ' ' || to_char(_r.day14 + 7, 'YYYY')
       WHERE dedupe_key LIKE 'sick_day15:' || _r.id || ':in_app:hr:%' AND body NOT LIKE '%åtgärd senast%';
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