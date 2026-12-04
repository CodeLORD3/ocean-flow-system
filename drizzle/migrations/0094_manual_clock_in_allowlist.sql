CREATE OR REPLACE FUNCTION public.manual_clock_overlap(_employee_id uuid, _from timestamptz, _to timestamptz) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN public.can_forgotten_clock_out() THEN (
    SELECT count(*)::int FROM public.time_entries t
    WHERE t.employee_id = _employee_id AND coalesce(t.correction_kind, '') <> 'void'
      AND NOT EXISTS (SELECT 1 FROM public.time_entries x WHERE x.corrects_entry_id = t.id)
      AND t.occurred_at BETWEEN _from - interval '1 minute' AND coalesce(_to, _from + interval '12 hours') + interval '1 minute')
  ELSE 0 END
$$;
REVOKE EXECUTE ON FUNCTION public.manual_clock_overlap(uuid, timestamptz, timestamptz) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.manual_clock_overlap(uuid, timestamptz, timestamptz) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.scheduled_not_clocked_in() RETURNS TABLE (shift_id uuid, employee_id uuid, employee_name text, store_id uuid, store_name text, date date, start_time time, end_time time, break_minutes int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.id, s.employee_id, trim(coalesce(e.first_name,'') || ' ' || coalesce(e.last_name,'')), s.store_id, st.name, s.date, s.start_time, s.end_time, s.break_minutes
  FROM public.shifts s JOIN public.employees e ON e.id = s.employee_id LEFT JOIN public.stores st ON st.id = s.store_id
  WHERE public.can_forgotten_clock_out() AND s.published_at IS NOT NULL
    AND s.date = (now() AT TIME ZONE 'Europe/Stockholm')::date
    AND s.start_time <= (now() AT TIME ZONE 'Europe/Stockholm')::time
    AND NOT EXISTS (SELECT 1 FROM public.time_entries t WHERE t.employee_id = s.employee_id AND t.type = 'in'
      AND coalesce(t.correction_kind, '') <> 'void' AND (t.occurred_at AT TIME ZONE 'Europe/Stockholm')::date = s.date)
  ORDER BY s.start_time, 3
$$;
REVOKE EXECUTE ON FUNCTION public.scheduled_not_clocked_in() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.scheduled_not_clocked_in() TO authenticated, service_role;

-- _rows: [{type, occurred_at}] i ordning, börjar med 'in'.
CREATE OR REPLACE FUNCTION public.manual_clock_in(_employee_id uuid, _store_id uuid, _rows jsonb, _note text) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r jsonb; t text; at timestamptz; prev timestamptz; n int := 0; le text; ws uuid; expected text[] := ARRAY['in','rast_start','rast_slut','ut']; i int := 0; types text[] := '{}';
BEGIN
  IF NOT public.can_forgotten_clock_out() THEN RAISE EXCEPTION 'Du har inte behörighet att lägga in stämplingar'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.employees WHERE id = _employee_id) THEN RAISE EXCEPTION 'Personen finns inte'; END IF;
  SELECT legal_entity_id INTO le FROM public.stores WHERE id = _store_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Butiken finns inte'; END IF;
  SELECT id INTO ws FROM public.work_sites WHERE store_id = _store_id AND is_active ORDER BY sort_order NULLS LAST, created_at LIMIT 1;
  IF jsonb_typeof(_rows) <> 'array' OR jsonb_array_length(_rows) NOT BETWEEN 1 AND 4 THEN RAISE EXCEPTION 'Ogiltiga stämplingar'; END IF;
  SELECT array_agg(x->>'type') INTO types FROM jsonb_array_elements(_rows) x;
  IF NOT (types IN (ARRAY['in'], ARRAY['in','ut'], ARRAY['in','rast_start','rast_slut'], ARRAY['in','rast_start','rast_slut','ut'])) THEN RAISE EXCEPTION 'Ogiltig ordning på stämplingarna'; END IF;
  FOR r IN SELECT * FROM jsonb_array_elements(_rows) LOOP
    at := (r->>'occurred_at')::timestamptz;
    IF prev IS NOT NULL AND at < prev THEN RAISE EXCEPTION 'Utstämplingen får inte vara före instämplingen och rasten måste ligga inom passet'; END IF;
    IF at > now() + interval '5 minutes' THEN RAISE EXCEPTION 'Tiden får inte vara i framtiden'; END IF;
    prev := at;
  END LOOP;
  FOR r IN SELECT * FROM jsonb_array_elements(_rows) LOOP
    INSERT INTO public.time_entries (employee_id, store_id, legal_entity_id, work_site_id, type, occurred_at, source, created_by, note)
    VALUES (_employee_id, _store_id, le, ws, r->>'type', (r->>'occurred_at')::timestamptz, 'manual', auth.uid(), coalesce(nullif(trim(_note), ''), 'Glömd instämpling – inlagd av chef'));
    n := n + 1;
  END LOOP;
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION public.manual_clock_in(uuid, uuid, jsonb, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.manual_clock_in(uuid, uuid, jsonb, text) TO authenticated, service_role;