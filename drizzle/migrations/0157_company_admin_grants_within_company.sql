-- Bolagsadmin får dela ut behörighet inom sina bolag, aldrig admin och aldrig till sig själv.
CREATE OR REPLACE FUNCTION public.is_company_access_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles r
    WHERE r.user_id = auth.uid() AND r.role::text = 'company_admin')
$$;
REVOKE ALL ON FUNCTION public.is_company_access_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_company_access_admin() TO authenticated, service_role;

-- Prövar en bolagsadmins utdelning. Ger personens bolag, eller avbryter med fel.
CREATE OR REPLACE FUNCTION public._company_access_guard(
  _staff_id uuid, _role text, _portals text[], _tenant_ids text[], _company_ids text[], _region_tags text[], _store_ids uuid[])
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_user uuid; v_mine text[]; v_target text[];
  c_roles constant text[] := ARRAY['store_staff','store_manager','multi_store_manager','wholesale_staff','company_admin'];
BEGIN
  IF NOT public.is_company_access_admin() THEN
    RAISE EXCEPTION 'Endast administratörer kan ändra behörigheter.';
  END IF;
  SELECT array_agg(DISTINCT us.scope_value) INTO v_mine FROM public.user_scopes us
   WHERE us.user_id = auth.uid() AND us.scope_type IN ('company','entity');
  v_mine := COALESCE(v_mine, '{}'::text[]);

  SELECT s.user_id INTO v_user FROM public.staff s WHERE s.id = _staff_id;
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Personalen saknar inloggningskonto och kan inte få behörigheter.';
  END IF;
  IF v_user = auth.uid() THEN
    RAISE EXCEPTION 'Du kan inte ändra din egen behörighet.';
  END IF;

  -- Alla personalkort på kontot räknas: eget bolag och hemmabutikens bolag.
  SELECT array_agg(DISTINCT x.le) INTO v_target
    FROM public.staff s LEFT JOIN public.stores st ON st.id = s.store_id
    CROSS JOIN LATERAL (VALUES (s.legal_entity_id), (st.legal_entity_id)) x(le)
   WHERE s.user_id = v_user AND x.le IS NOT NULL;
  IF v_target IS NULL OR NOT v_target <@ v_mine THEN
    RAISE EXCEPTION 'Personen tillhör inte ditt bolag.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = v_user AND NOT r.role::text = ANY (c_roles))
     OR EXISTS (SELECT 1 FROM public.user_scopes us WHERE us.user_id = v_user
                 AND (us.scope_type = 'platform' OR (us.scope_type = 'portal' AND us.scope_value = 'admin'))) THEN
    RAISE EXCEPTION 'Kontot kan bara ändras av en administratör.';
  END IF;

  IF COALESCE(_role, '') <> '' AND NOT _role = ANY (c_roles) THEN
    RAISE EXCEPTION 'Du kan inte dela ut den rollen.';
  END IF;
  IF EXISTS (SELECT 1 FROM unnest(COALESCE(_portals, '{}'::text[])) p
              WHERE p IS NULL OR NOT (p IN ('shop','production')
                 OR (p = 'wholesale' AND COALESCE(_role, '') = 'company_admin'))) THEN
    -- Portalen wholesale räknas som admin i has_role() och följer därför bara med bolagsadmin.
    RAISE EXCEPTION 'Adminportalen kan bara ges ihop med rollen Bolagsadmin.';
  END IF;
  IF COALESCE(cardinality(_tenant_ids), 0) > 0 OR COALESCE(cardinality(_region_tags), 0) > 0
     OR NOT COALESCE(_company_ids, '{}'::text[]) <@ v_mine
     OR EXISTS (SELECT 1 FROM unnest(COALESCE(_store_ids, '{}'::uuid[])) sid
                 WHERE NOT EXISTS (SELECT 1 FROM public.stores st
                                    WHERE st.id = sid AND st.legal_entity_id = ANY (v_mine))) THEN
    RAISE EXCEPTION 'Du kan bara ge åtkomst till ditt eget bolag och dess butiker.';
  END IF;
  RETURN v_target[1];
END $$;
REVOKE ALL ON FUNCTION public._company_access_guard(uuid,text,text[],text[],text[],text[],uuid[]) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.set_user_access(_staff_id uuid, _role text, _portals text[], _tenant_ids text[], _company_ids text[], _region_tags text[], _store_ids uuid[])
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_user uuid; v_company text; v_companies text[] := COALESCE(_company_ids, '{}'::text[]);
BEGIN
  IF NOT (public.is_platform_admin(auth.uid()) OR public.is_access_admin()) THEN
    v_company := public._company_access_guard(_staff_id, _role, _portals, _tenant_ids, _company_ids, _region_tags, _store_ids);
    -- Utan butik och bolag skulle kontot se alla bolag: begränsa till personens bolag.
    IF cardinality(v_companies) = 0 AND COALESCE(cardinality(_store_ids), 0) = 0 THEN
      v_companies := ARRAY[v_company];
    END IF;
  END IF;

  SELECT user_id INTO v_user FROM public.staff WHERE id = _staff_id;
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Personalen saknar inloggningskonto och kan inte få behörigheter.';
  END IF;

  IF _role = 'platform_admin' AND NOT public.is_platform_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Endast plattformsadministratörer kan tilldela plattformsrollen.';
  END IF;

  DELETE FROM public.user_scopes WHERE user_id = v_user
    AND scope_type IN ('portal','store','tenant','region','company','entity','platform');

  INSERT INTO public.user_scopes (user_id, scope_type, scope_value)
  SELECT v_user, 'portal', p FROM unnest(COALESCE(_portals,'{}'::text[])) p
  ON CONFLICT DO NOTHING;
  INSERT INTO public.user_scopes (user_id, scope_type, scope_value)
  SELECT v_user, 'store', sid::text FROM unnest(COALESCE(_store_ids,'{}'::uuid[])) sid
  ON CONFLICT DO NOTHING;
  INSERT INTO public.user_scopes (user_id, scope_type, scope_value)
  SELECT v_user, 'tenant', t FROM unnest(COALESCE(_tenant_ids,'{}'::text[])) t
  ON CONFLICT DO NOTHING;
  INSERT INTO public.user_scopes (user_id, scope_type, scope_value)
  SELECT v_user, 'region', r FROM unnest(COALESCE(_region_tags,'{}'::text[])) r
  ON CONFLICT DO NOTHING;
  INSERT INTO public.user_scopes (user_id, scope_type, scope_value)
  SELECT v_user, 'company', c FROM unnest(v_companies) c
  ON CONFLICT DO NOTHING;

  IF _role = 'platform_admin' THEN
    INSERT INTO public.user_scopes (user_id, scope_type, scope_value)
    VALUES (v_user, 'platform', 'all') ON CONFLICT DO NOTHING;
  END IF;

  DELETE FROM public.user_roles WHERE user_id = v_user;
  IF _role IS NOT NULL AND _role <> '' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (v_user, _role::app_role) ON CONFLICT DO NOTHING;
  END IF;
END $$;

-- Butikskoppling: en bolagsadmin når bara sina bolag även den här vägen.
CREATE OR REPLACE FUNCTION public.set_store_membership(_staff_id uuid, _store_id uuid, _member boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_user uuid; v_left int;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin') OR public.staff_has_store(_store_id)) THEN
    RAISE EXCEPTION 'Du saknar behörighet för den butiken.';
  END IF;
  IF public.is_company_access_admin() AND NOT (public.is_platform_admin(auth.uid()) OR public.is_access_admin()) THEN
    PERFORM public._company_access_guard(_staff_id, NULL, NULL, NULL, NULL, NULL, ARRAY[_store_id]);
  END IF;

  SELECT user_id INTO v_user FROM public.staff WHERE id = _staff_id;
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Personalen saknar inloggningskonto och kan inte kopplas till butiken.';
  END IF;

  IF public.has_role(v_user, 'admin') THEN
    RETURN;
  END IF;

  IF _member THEN
    INSERT INTO public.user_scopes (user_id, scope_type, scope_value)
    VALUES (v_user, 'store', _store_id::text)
    ON CONFLICT DO NOTHING;
    INSERT INTO public.user_scopes (user_id, scope_type, scope_value)
    VALUES (v_user, 'portal', 'shop')
    ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM public.user_scopes
    WHERE user_id = v_user AND scope_type = 'store' AND scope_value = _store_id::text;

    SELECT count(*) INTO v_left FROM public.user_scopes
    WHERE user_id = v_user AND scope_type = 'store';

    IF v_left = 0 THEN
      DELETE FROM public.user_scopes
      WHERE user_id = v_user AND scope_type = 'portal' AND scope_value = 'shop';
    END IF;
  END IF;
END $$;
