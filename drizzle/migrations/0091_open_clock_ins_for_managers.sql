CREATE OR REPLACE FUNCTION public.can_manual_punch(_store_id uuid, _legal_entity_id text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_platform_admin(auth.uid()) OR public.has_role(auth.uid(), 'admin'::app_role)
    OR ((public.has_role(auth.uid(), 'store_manager'::app_role) OR public.has_role(auth.uid(), 'multi_store_manager'::app_role))
        AND _store_id IS NOT NULL AND public.can_see_clock_store(_store_id, _legal_entity_id))
$$;
REVOKE EXECUTE ON FUNCTION public.can_manual_punch(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_manual_punch(uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.open_clock_ins()
RETURNS TABLE(employee_id uuid, employee_name text, store_id uuid, store_name text, legal_entity_id text, work_site_id uuid,
  in_entry_id uuid, in_at timestamptz, open_break_start timestamptz, shift_start time, shift_end time, shift_break_minutes integer, arbetsdag date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH live AS (
    SELECT te.* FROM public.time_entries te
    WHERE te.occurred_at >= now() - interval '14 days' AND coalesce(te.correction_kind, '') <> 'void'
      AND NOT EXISTS (SELECT 1 FROM public.time_entries c WHERE c.corrects_entry_id = te.id AND c.correction_kind IN ('void', 'replace'))
  ), last AS (
    SELECT DISTINCT ON (l.employee_id) l.* FROM live l ORDER BY l.employee_id, l.occurred_at DESC, l.registered_at DESC
  ), lastin AS (
    SELECT DISTINCT ON (l.employee_id) l.employee_id, l.id, l.occurred_at, l.store_id, l.legal_entity_id, l.work_site_id
    FROM live l WHERE l.type = 'in' ORDER BY l.employee_id, l.occurred_at DESC
  )
  SELECT e.id, trim(concat_ws(' ', e.first_name, e.last_name)), i.store_id, s.name, i.legal_entity_id, i.work_site_id,
    i.id, i.occurred_at, CASE WHEN la.type = 'rast_start' THEN la.occurred_at END,
    sh.start_time, sh.end_time, sh.break_minutes, (i.occurred_at AT TIME ZONE 'Europe/Stockholm')::date
  FROM last la JOIN lastin i ON i.employee_id = la.employee_id AND i.occurred_at <= la.occurred_at
  JOIN public.employees e ON e.id = la.employee_id
  LEFT JOIN public.stores s ON s.id = i.store_id
  LEFT JOIN LATERAL (SELECT x.start_time, x.end_time, x.break_minutes FROM public.shifts x
    WHERE x.employee_id = e.id AND x.date = (i.occurred_at AT TIME ZONE 'Europe/Stockholm')::date ORDER BY x.start_time LIMIT 1) sh ON true
  WHERE la.type IN ('in', 'rast_start', 'rast_slut') AND public.can_manual_punch(i.store_id, i.legal_entity_id)
  ORDER BY i.occurred_at
$$;
REVOKE EXECUTE ON FUNCTION public.open_clock_ins() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.open_clock_ins() TO authenticated, service_role;