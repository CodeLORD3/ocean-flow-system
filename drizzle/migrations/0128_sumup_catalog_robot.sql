CREATE TABLE public.sumup_robot_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL CHECK (length(trim(label)) BETWEEN 1 AND 120),
  merchant_code text REFERENCES public.sumup_merchants(merchant_code),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
GRANT SELECT ON public.sumup_robot_tokens TO authenticated;
GRANT ALL ON public.sumup_robot_tokens TO service_role;
ALTER TABLE public.sumup_robot_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY sumup_robot_tokens_admin_read ON public.sumup_robot_tokens FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()),'admin')) OR (select public.is_platform_admin((select auth.uid()))));

CREATE TABLE public.sumup_catalog_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_code text NOT NULL REFERENCES public.sumup_merchants(merchant_code),
  kind text NOT NULL CHECK (kind IN ('export','import')),
  status text NOT NULL CHECK (status IN ('ok','fel')),
  rows integer,
  excluded jsonb,
  file_sha256 text,
  actor text NOT NULL CHECK (actor IN ('robot','panel')),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  message text CHECK (message IS NULL OR length(message) <= 2048),
  details jsonb
);
CREATE INDEX sumup_catalog_runs_merchant_idx ON public.sumup_catalog_runs (merchant_code, kind, started_at DESC);
GRANT SELECT ON public.sumup_catalog_runs TO authenticated;
GRANT ALL ON public.sumup_catalog_runs TO service_role;
ALTER TABLE public.sumup_catalog_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY sumup_catalog_runs_staff_read ON public.sumup_catalog_runs FOR SELECT TO authenticated
  USING ((select public.is_staff()) OR (select public.is_platform_admin((select auth.uid()))));

ALTER TABLE public.sumup_merchants
  ADD COLUMN catalog_robot_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN last_catalog_import_at timestamptz,
  ADD COLUMN last_catalog_import_status text;

CREATE OR REPLACE FUNCTION public.sumup_robot_token_create(_label text, _merchant_code text, _token_hash text, _created_by uuid)
RETURNS uuid LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO sumup_robot_tokens(label, merchant_code, token_hash, created_by) VALUES (trim(_label), nullif(_merchant_code,''), _token_hash, _created_by) RETURNING id;
$$;
CREATE OR REPLACE FUNCTION public.sumup_robot_token_revoke(_id uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  WITH u AS (UPDATE sumup_robot_tokens SET revoked_at = now() WHERE id = _id AND revoked_at IS NULL RETURNING 1) SELECT exists(SELECT 1 FROM u);
$$;
REVOKE EXECUTE ON FUNCTION public.sumup_robot_token_create(text,text,text,uuid) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sumup_robot_token_revoke(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sumup_robot_token_create(text,text,text,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.sumup_robot_token_revoke(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.sumup_set_catalog_robot(_merchant_code text, _enabled boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (coalesce(has_role((select auth.uid()),'admin'),false) OR coalesce(is_platform_admin((select auth.uid())),false)) THEN RAISE EXCEPTION 'Endast administratör'; END IF;
  UPDATE sumup_merchants SET catalog_robot_enabled = _enabled WHERE merchant_code = _merchant_code;
  IF NOT FOUND THEN RAISE EXCEPTION 'Okänd profil'; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.sumup_set_catalog_robot(text,boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.sumup_set_catalog_robot(text,boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.sumup_catalog_log_panel_export(_merchant_code text, _rows integer, _excluded jsonb, _file_sha256 text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE rid uuid;
BEGIN
  IF NOT (coalesce(is_staff(),false) OR coalesce(is_platform_admin((select auth.uid())),false)) THEN RAISE EXCEPTION 'Endast personal'; END IF;
  IF _rows IS NULL OR _rows < 0 OR _file_sha256 !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Ogiltig export'; END IF;
  INSERT INTO sumup_catalog_runs(merchant_code, kind, status, rows, excluded, file_sha256, actor, finished_at, details)
  VALUES (_merchant_code, 'export', 'ok', _rows, _excluded, _file_sha256, 'panel', now(), jsonb_build_object('user_id', (select auth.uid())))
  RETURNING id INTO rid;
  RETURN rid;
END $$;
REVOKE EXECUTE ON FUNCTION public.sumup_catalog_log_panel_export(text,integer,jsonb,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.sumup_catalog_log_panel_export(text,integer,jsonb,text) TO authenticated, service_role;