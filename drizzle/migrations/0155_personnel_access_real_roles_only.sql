-- Personalkort och anställningar: rätten kommer bara från en riktig roll i user_roles,
-- aldrig från portalen grossist (production) eller admin (wholesale) i user_scopes.
CREATE OR REPLACE FUNCTION public.is_personnel_admin(_user_id uuid DEFAULT auth.uid())
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles r
    WHERE r.user_id = _user_id AND r.role::text IN ('admin','platform_admin','company_admin'))
$$;
COMMENT ON FUNCTION public.is_personnel_admin(uuid) IS 'Personaladmin: läser bara user_roles. Portalscope räknas aldrig (has_role(admin) gör det).';

-- Butikschefers befintliga läsrätt till lönehistorik m.m. behålls oförändrad.
CREATE OR REPLACE FUNCTION public.is_personnel_reader()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.is_personnel_admin() OR EXISTS (SELECT 1 FROM public.user_roles r
    WHERE r.user_id = auth.uid() AND r.role::text IN ('store_manager','multi_store_manager'))
$$;

-- Bara namn, till vyer som visar vem som gjort något. Samma krets som tidigare, inga personuppgifter.
CREATE OR REPLACE FUNCTION public.employee_names()
RETURNS TABLE(id uuid, staff_id uuid, first_name text, last_name text, is_active boolean, store_ids uuid[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH g AS MATERIALIZED (SELECT public.is_staff_manager() AS alla)
  SELECT e.id, e.staff_id, e.first_name, e.last_name, e.is_active,
    ARRAY(SELECT DISTINCT em.store_id FROM public.employments em
      WHERE em.employee_id = e.id AND em.is_active AND em.store_id IS NOT NULL)
  FROM public.employees e, g
  WHERE auth.uid() IS NOT NULL AND coalesce(e.is_test, false) = false
    AND (CASE WHEN g.alla THEN
           NOT EXISTS (SELECT 1 FROM public.employments em WHERE em.employee_id = e.id)
           OR EXISTS (SELECT 1 FROM public.employments em WHERE em.employee_id = e.id
             AND (em.legal_entity_id IS NULL OR public.can_see_company(em.legal_entity_id)))
         ELSE false END
         OR public.can_see_employee(e.id))
$$;

-- Lön, telefon och ålder på personalkortet: egna uppgifter, personaladmin och butikschef.
CREATE OR REPLACE FUNCTION public.staff_private_fields()
RETURNS TABLE(id uuid, age integer, phone text, hourly_rate numeric, monthly_salary numeric, employment_type text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH g AS MATERIALIZED (
    SELECT public.is_personnel_reader() AS chef,
           (auth.uid() IS NULL AND coalesce(auth.role(), 'service_role') = 'service_role') AS tjanst)
  SELECT s.id, s.age::integer, s.phone, s.hourly_rate::numeric, s.monthly_salary::numeric, s.employment_type::text
  FROM public.staff s, g
  WHERE g.tjanst OR s.user_id = auth.uid() OR (g.chef AND public.can_see_company(s.legal_entity_id))
$$;

REVOKE ALL ON FUNCTION public.is_personnel_admin(uuid), public.is_personnel_reader(), public.employee_names(), public.staff_private_fields() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_personnel_admin(uuid), public.is_personnel_reader(), public.employee_names(), public.staff_private_fields() TO authenticated, service_role;

-- Funktioner: byt portalbaserad rätt mot riktig roll, resten av varje funktion är orörd.
DO $m$
DECLARE f record; d text; n text;
BEGIN
  FOR f IN SELECT p.oid, p.proname FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN (
    'can_see_employee','can_manage_employee_folder','get_employee_pnr','set_employee_pnr','lookup_employee_by_pnr',
    'comp_adjust','decide_absence_request','register_sick_period','end_sick_period','undo_sick_period',
    'pk_can_read','pk_can_read_salary','pk_link_staff','clock_inspector_reveal_pnr','set_user_access','set_user_scopes')
  LOOP
    d := pg_get_functiondef(f.oid);
    n := replace(d, 'public.is_staff_manager()', 'public.is_personnel_admin()');
    n := regexp_replace(n, 'public\.has_role\(\s*auth\.uid\(\)\s*,\s*''admin''(::(public\.)?app_role)?\s*\)', 'public.is_personnel_admin()', 'g');
    IF f.proname IN ('set_user_access','set_user_scopes') THEN
      n := regexp_replace(n, '\s+OR EXISTS \(\s*SELECT 1 FROM public\.user_scopes\s+WHERE user_id = auth\.uid\(\) AND scope_type = ''portal''\s+AND scope_value IN \(''admin'',\s*''wholesale''\)\s*\)', '', 'g');
      IF n ~ 'auth\.uid\(\) AND scope_type' THEN RAISE EXCEPTION 'portalvillkor kvar i %', f.proname; END IF;
    END IF;
    IF n = d THEN RAISE EXCEPTION 'ingen ändring i %', f.proname; END IF;
    EXECUTE n;
  END LOOP;

  d := pg_get_functiondef('public.fortnox_link_employee(text,text,uuid,uuid)'::regprocedure);
  n := regexp_replace(d, 'OR NOT \(\s*public\.has_role\(p_actor_id.*?\)\s*\)\s*THEN', 'OR NOT public.is_personnel_admin(p_actor_id) THEN');
  IF n = d OR n ~ 'user_scopes' THEN RAISE EXCEPTION 'fortnox_link_employee oförändrad'; END IF;
  EXECUTE n;

  d := pg_get_functiondef((SELECT oid FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='payroll_basis_period'));
  n := replace(d, 'WHERE public.is_staff()', 'WHERE public.is_personnel_reader()');
  IF n = d THEN RAISE EXCEPTION 'payroll_basis_period oförändrad'; END IF;
  EXECUTE n;
END $m$;

-- Policyer: samma villkor som förut men med riktig roll i stället för portal.
DO $m$
DECLARE p record; q text; c text;
BEGIN
  FOR p IN SELECT tablename, policyname, qual, with_check FROM pg_policies WHERE schemaname = 'public' AND tablename IN (
    'employees','employments','employment_wages','employment_contracts','employment_contract_templates','employee_documents',
    'employee_competencies','employee_day_flags','employee_fixed_start_rules','staff','staff_salary_history','benefits',
    'break_exemptions','payroll_lines','payroll_deductions','payroll_export_lines','payroll_export_log','lf_pension_exports',
    'vacation_balances','vacation_balance_adjustments','absence_days','hr_notifications','hr_notification_preferences',
    'user_roles','user_scopes')
    AND (coalesce(qual,'')||coalesce(with_check,'')) ~ 'is_staff_manager\(\)|has_role\(auth\.uid\(\), ''admin''::app_role\)'
  LOOP
    q := regexp_replace(p.qual, 'is_staff_manager\(\)|has_role\(auth\.uid\(\), ''admin''::app_role\)', 'public.is_personnel_admin()', 'g');
    c := regexp_replace(p.with_check, 'is_staff_manager\(\)|has_role\(auth\.uid\(\), ''admin''::app_role\)', 'public.is_personnel_admin()', 'g');
    EXECUTE format('ALTER POLICY %I ON public.%I', p.policyname, p.tablename)
      || coalesce(' USING (' || q || ')', '') || coalesce(' WITH CHECK (' || c || ')', '');
  END LOOP;
END $m$;

-- Löneuppgifter som all inloggad personal kunde läsa.
ALTER POLICY "Staff can read salary history" ON public.staff_salary_history USING (
  staff_id IN (SELECT s.id FROM public.staff s WHERE s.user_id = (SELECT auth.uid()))
  OR ((SELECT public.is_personnel_reader()) AND (staff_id IS NULL OR EXISTS (
    SELECT 1 FROM public.staff par WHERE par.id = staff_salary_history.staff_id AND public.can_see_company(par.legal_entity_id)))));
ALTER POLICY "Payroll lines are visible within scoped company and store" ON public.payroll_lines USING (
  public.employee_is_self(employee_id)
  OR ((SELECT public.is_personnel_reader()) AND public.can_see_company(legal_entity_id) AND (store_id IS NULL OR public.can_see_store(store_id))));
ALTER POLICY "payroll_export_lines_read" ON public.payroll_export_lines USING (
  (SELECT public.is_personnel_reader()) OR public.employee_is_self(employee_id));
ALTER POLICY "Payroll export logs are visible within company" ON public.payroll_export_log USING (
  (SELECT public.is_personnel_reader()) AND public.can_see_company(legal_entity_id));
ALTER POLICY "fortnox_employees_rw" ON public.fortnox_employees
  USING ((SELECT public.is_personnel_reader()) AND public.can_see_company(legal_entity_code))
  WITH CHECK ((SELECT public.is_personnel_reader()) AND public.can_see_company(legal_entity_code));

-- Personalvyn: känsliga fält kommer från den behörighetsstyrda funktionen.
CREATE OR REPLACE VIEW public.staff_access WITH (security_invoker = true) AS
SELECT s.id, s.first_name, s.last_name, p.age, p.phone, s.email, s.workplace, s.profile_image_url, s.store_id, s.created_at,
  s.user_id, s.must_change_password, s.legal_entity_id, p.hourly_rate,
  user_portals(s.user_id) AS portal_access,
  user_store_ids(s.user_id) AS allowed_store_ids,
  ARRAY(SELECT user_company_ids(s.user_id) AS user_company_ids) AS allowed_company_ids,
  ARRAY(SELECT user_region_tags(s.user_id) AS user_region_tags) AS allowed_region_tags,
  (ARRAY(SELECT user_tenant_ids(s.user_id) AS user_tenant_ids))::text[] AS allowed_tenant_ids,
  user_primary_role(s.user_id) AS primary_role,
  is_platform_admin(s.user_id) AS is_platform_admin,
  st.name AS store_name, s.preferred_lang
FROM public.staff s
  LEFT JOIN public.stores st ON st.id = s.store_id
  LEFT JOIN public.staff_private_fields() p ON p.id = s.id
WHERE s.user_id = auth.uid() OR (is_staff() AND can_see_company(s.legal_entity_id));

-- Direktläsning av personaltabellen ger inte längre lön, telefon eller ålder.
REVOKE SELECT ON public.staff FROM anon, authenticated;
GRANT SELECT (id, first_name, last_name, email, workplace, profile_image_url, store_id, created_at, user_id,
  must_change_password, legal_entity_id, preferred_lang) ON public.staff TO authenticated;
