DROP POLICY IF EXISTS "shifts store colleagues read published" ON public.shifts;

CREATE OR REPLACE FUNCTION public.shift_colleagues(_from date, _to date, _manager boolean DEFAULT false, _next boolean DEFAULT false)
RETURNS TABLE(work_date date, store_id uuid, store_name text, name text, start_time time, end_time time, shift_type text, is_self boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH mine AS MATERIALIZED (
    SELECT id FROM public.my_employee_ids() AS ids(id)
  ), own_days AS MATERIALIZED (
    SELECT DISTINCT s.date, s.store_id FROM public.shifts s
    WHERE s.status = 'published' AND s.employee_id IN (SELECT id FROM mine)
      AND s.date >= _from AND (s.date <= _to OR _next)
  ), selected_days AS MATERIALIZED (
    SELECT d.* FROM own_days d
    WHERE NOT _next OR d.date = (SELECT min(date) FROM own_days)
  ), managed_stores AS MATERIALIZED (
    SELECT st.id FROM public.stores st
    WHERE _manager AND public.can_manage_schedule(st.id, st.legal_entity_id)
  )
  SELECT s.date, st.id, st.name,
    CASE WHEN s.employee_id IS NULL THEN 'Öppet pass' ELSE concat_ws(' ', e.first_name, e.last_name) END,
    s.start_time, s.end_time, coalesce(t.name, 'Pass'),
    coalesce(s.employee_id IN (SELECT id FROM mine), false)
  FROM public.shifts s
  JOIN public.stores st ON st.id = s.store_id
  LEFT JOIN public.employees e ON e.id = s.employee_id
  LEFT JOIN public.shift_types t ON t.id = s.shift_type_id
  WHERE (SELECT auth.uid()) IS NOT NULL AND s.status = 'published'
    AND (
      (NOT _manager AND EXISTS (SELECT 1 FROM selected_days d WHERE d.date = s.date AND d.store_id = s.store_id))
      OR (_manager AND s.date BETWEEN _from AND _to AND s.store_id IN (SELECT id FROM managed_stores))
    )
  ORDER BY s.date, st.name, st.id, s.start_time, s.end_time, s.employee_id NULLS LAST, s.id;
$$;
REVOKE ALL ON FUNCTION public.shift_colleagues(date, date, boolean, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shift_colleagues(date, date, boolean, boolean) TO authenticated, service_role;
CREATE INDEX IF NOT EXISTS shifts_published_employee_date_store_idx ON public.shifts (employee_id, date, store_id) WHERE status = 'published';
CREATE INDEX IF NOT EXISTS shifts_published_store_date_start_idx ON public.shifts (store_id, date, start_time, id) WHERE status = 'published';