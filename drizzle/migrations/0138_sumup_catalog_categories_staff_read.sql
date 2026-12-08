-- Fix only the unrestricted SELECT policy on SumUp catalog categories.
ALTER POLICY "Inloggade läser kassakategorier"
ON public.sumup_catalog_categories
TO authenticated
USING ((SELECT public.is_staff()) OR (SELECT public.is_platform_admin(auth.uid())));

-- Executable access regression tests. No business rows or accounts are written.
DO $test$
DECLARE
  outsider uuid := gen_random_uuid();
  staff_user uuid;
  admin_user uuid;
  expected integer;
  actual integer;
  old_sub text := current_setting('request.jwt.claim.sub', true);
  old_claims text := current_setting('request.jwt.claims', true);
BEGIN
  SELECT count(*) INTO expected FROM public.sumup_catalog_categories;
  IF expected = 0 THEN RAISE EXCEPTION 'Access regression test needs existing category rows'; END IF;
  SELECT user_id INTO staff_user FROM public.staff WHERE user_id IS NOT NULL ORDER BY id LIMIT 1;
  SELECT user_id INTO admin_user FROM public.user_roles WHERE role IN ('admin', 'platform_admin') ORDER BY user_id LIMIT 1;
  IF staff_user IS NULL OR admin_user IS NULL THEN RAISE EXCEPTION 'Access regression test needs staff and admin identities'; END IF;
  IF EXISTS (SELECT 1 FROM public.staff WHERE user_id = outsider) OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = outsider) THEN
    RAISE EXCEPTION 'Test identity unexpectedly exists';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', outsider::text, true);
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', outsider, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  EXECUTE 'SELECT count(*) FROM public.sumup_catalog_categories' INTO actual;
  IF actual <> 0 THEN RAISE EXCEPTION 'Unlinked authenticated account can read % categories', actual; END IF;
  EXECUTE 'RESET ROLE';

  PERFORM set_config('request.jwt.claim.sub', staff_user::text, true);
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', staff_user, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  EXECUTE 'SELECT count(*) FROM public.sumup_catalog_categories' INTO actual;
  IF actual <> expected THEN RAISE EXCEPTION 'Staff category access changed: % instead of %', actual, expected; END IF;
  EXECUTE 'RESET ROLE';

  PERFORM set_config('request.jwt.claim.sub', admin_user::text, true);
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', admin_user, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  EXECUTE 'SELECT count(*) FROM public.sumup_catalog_categories' INTO actual;
  IF actual <> expected THEN RAISE EXCEPTION 'Admin category access changed: % instead of %', actual, expected; END IF;
  EXECUTE 'RESET ROLE';

  PERFORM set_config('request.jwt.claim.sub', coalesce(old_sub, ''), true);
  PERFORM set_config('request.jwt.claims', coalesce(old_claims, ''), true);
END
$test$;