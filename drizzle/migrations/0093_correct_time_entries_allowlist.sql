CREATE OR REPLACE FUNCTION public.correct_time_entries(_changes jsonb, _note text) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c jsonb; e public.time_entries; emp uuid; dag date; prev timestamptz; r record; n int := 0;
BEGIN
  IF NOT public.can_forgotten_clock_out() THEN RAISE EXCEPTION 'Du har inte behörighet att ändra stämplingar'; END IF;
  IF jsonb_typeof(_changes) <> 'array' OR jsonb_array_length(_changes) = 0 THEN RAISE EXCEPTION 'Inga ändringar'; END IF;
  CREATE TEMP TABLE _chg (id uuid PRIMARY KEY, at timestamptz NOT NULL) ON COMMIT DROP;
  FOR c IN SELECT * FROM jsonb_array_elements(_changes) LOOP
    SELECT * INTO e FROM public.time_entries t WHERE t.id = (c->>'entry_id')::uuid
      AND coalesce(t.correction_kind, '') <> 'void'
      AND NOT EXISTS (SELECT 1 FROM public.time_entries x WHERE x.corrects_entry_id = t.id);
    IF NOT FOUND THEN RAISE EXCEPTION 'Stämplingen finns inte eller är redan ändrad'; END IF;
    IF emp IS NULL THEN emp := e.employee_id; dag := (e.occurred_at AT TIME ZONE 'Europe/Stockholm')::date;
    ELSIF emp <> e.employee_id OR dag <> (e.occurred_at AT TIME ZONE 'Europe/Stockholm')::date THEN RAISE EXCEPTION 'Ändringar måste gälla samma person och dag'; END IF;
    IF (c->>'occurred_at')::timestamptz > now() + interval '5 minutes' THEN RAISE EXCEPTION 'Tiden får inte vara i framtiden'; END IF;
    INSERT INTO _chg VALUES (e.id, (c->>'occurred_at')::timestamptz);
  END LOOP;
  -- Dagens gällande stämplingar i ursprunglig ordning måste behålla ordningen med de nya tiderna (ut efter in, rast inom passet).
  FOR r IN SELECT t.type, coalesce(g.at, t.occurred_at) AS at FROM public.time_entries t LEFT JOIN _chg g ON g.id = t.id
    WHERE t.employee_id = emp AND (t.occurred_at AT TIME ZONE 'Europe/Stockholm')::date = dag
      AND coalesce(t.correction_kind, '') <> 'void'
      AND NOT EXISTS (SELECT 1 FROM public.time_entries x WHERE x.corrects_entry_id = t.id)
    ORDER BY t.occurred_at, t.registered_at LOOP
    IF prev IS NOT NULL AND r.at < prev THEN RAISE EXCEPTION 'Ordningen stämmer inte: utstämplingen får inte vara före instämplingen och rasten måste ligga inom passet'; END IF;
    prev := r.at;
  END LOOP;
  FOR r IN SELECT t.*, g.at AS new_at FROM _chg g JOIN public.time_entries t ON t.id = g.id LOOP
    IF r.new_at = r.occurred_at THEN CONTINUE; END IF;
    INSERT INTO public.time_entries (employee_id, store_id, legal_entity_id, work_site_id, type, occurred_at, source, created_by, note, corrects_entry_id, correction_kind)
    VALUES (r.employee_id, r.store_id, r.legal_entity_id, r.work_site_id, r.type, r.new_at, 'correction', auth.uid(), coalesce(nullif(trim(_note), ''), 'Ändrad av chef'), r.id, 'replace');
    n := n + 1;
  END LOOP;
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION public.correct_time_entries(jsonb, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.correct_time_entries(jsonb, text) TO authenticated, service_role;