CREATE OR REPLACE FUNCTION public.is_access_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles r
    WHERE r.user_id = auth.uid() AND r.role::text IN ('admin','platform_admin'))
$$;
COMMENT ON FUNCTION public.is_access_admin() IS 'Får dela ut roller och scopes. Bolagsadmin och portaler räknas inte.';
REVOKE ALL ON FUNCTION public.is_access_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_access_admin() TO authenticated, service_role;

ALTER POLICY "Admins can manage roles" ON public.user_roles USING (public.is_access_admin()) WITH CHECK (public.is_access_admin());
ALTER POLICY "Admins manage scopes" ON public.user_scopes USING (public.is_access_admin()) WITH CHECK (public.is_access_admin());
ALTER POLICY "Users view own scopes" ON public.user_scopes USING (user_id = auth.uid() OR public.is_access_admin());

DO $m$
DECLARE f record; d text; n text;
BEGIN
  FOR f IN SELECT oid, proname FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname IN ('set_user_access','set_user_scopes') LOOP
    d := pg_get_functiondef(f.oid);
    n := replace(d, 'public.is_personnel_admin()', 'public.is_access_admin()');
    IF n = d THEN RAISE EXCEPTION 'ingen ändring i %', f.proname; END IF;
    EXECUTE n;
  END LOOP;
END $m$;