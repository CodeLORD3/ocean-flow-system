CREATE OR REPLACE FUNCTION public.shift_colleagues(_from date, _to date, _manager boolean DEFAULT false, _next boolean DEFAULT false)
RETURNS TABLE(work_date date, store_id uuid, store_name text, name text, start_time time, end_time time, shift_type text, is_self boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH today AS MATERIALIZED (
    SELECT (now() AT TIME ZONE 'Europe/Stockholm')::date AS day
  ), mine AS MATERIALIZED (
    SELECT id FROM public.my_employee_ids() AS ids(id)
  ), own_stores AS MATERIALIZED (
    SELECT DISTINCT s.store_id FROM public.shifts s CROSS JOIN today d
    WHERE s.status = 'published' AND s.date = d.day
      AND s.employee_id IN (SELECT id FROM mine)
  )
  SELECT s.date, st.id, st.name, concat_ws(' ', e.first_name, e.last_name),
    s.start_time, s.end_time, coalesce(t.name, 'Pass'),
    coalesce(s.employee_id IN (SELECT id FROM mine), false)
  FROM public.shifts s
  CROSS JOIN today d
  JOIN public.stores st ON st.id = s.store_id
  JOIN public.employees e ON e.id = s.employee_id
  LEFT JOIN public.shift_types t ON t.id = s.shift_type_id
  WHERE (SELECT auth.uid()) IS NOT NULL
    AND _from = d.day AND _to = d.day AND NOT coalesce(_next, false)
    AND s.date = d.day AND s.status = 'published'
    AND s.store_id IN (SELECT store_id FROM own_stores)
  ORDER BY st.name, st.id, s.start_time, s.end_time, s.employee_id, s.id;
$$;
REVOKE ALL ON FUNCTION public.shift_colleagues(date, date, boolean, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shift_colleagues(date, date, boolean, boolean) TO authenticated, service_role;
COMMENT ON FUNCTION public.shift_colleagues(date, date, boolean, boolean) IS 'Today only (Europe/Stockholm), own published workplaces only for every role. _manager is ignored; _next=true or dates other than today return no rows. Returns display fields only.';