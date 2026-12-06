ALTER TABLE public.sumup_robot_tokens DROP CONSTRAINT sumup_robot_tokens_merchant_code_fkey;
ALTER TABLE public.sumup_catalog_runs DROP CONSTRAINT sumup_catalog_runs_merchant_code_fkey;
UPDATE public.sumup_merchants SET merchant_code='MV3QH48B', api_key_env='SUMUP_API_KEY_MV3QH48B', label='Eriksberg (FSAB) pilot', fail_streak=0, last_error=NULL
  WHERE merchant_code='MRH1WK0Q' AND store_id='4d208dcf-cfc0-4724-b2bd-80e72a8337c8';
UPDATE public.sumup_catalog_runs SET merchant_code='MV3QH48B' WHERE merchant_code='MRH1WK0Q';
UPDATE public.sumup_catalog_audits SET merchant_code='MV3QH48B' WHERE merchant_code='MRH1WK0Q';
UPDATE public.sumup_robot_tokens SET merchant_code='MV3QH48B' WHERE merchant_code='MRH1WK0Q';
UPDATE public.sumup_product_map SET merchant_code='MV3QH48B' WHERE merchant_code='MRH1WK0Q';
UPDATE public.sumup_events SET merchant_code='MV3QH48B' WHERE merchant_code='MRH1WK0Q';
UPDATE public.sumup_poll_runs SET merchant_code='MV3QH48B' WHERE merchant_code='MRH1WK0Q';
UPDATE public.sumup_reconciliations SET merchant_code='MV3QH48B' WHERE merchant_code='MRH1WK0Q';
ALTER TABLE public.sumup_robot_tokens ADD CONSTRAINT sumup_robot_tokens_merchant_code_fkey FOREIGN KEY (merchant_code) REFERENCES public.sumup_merchants(merchant_code) ON UPDATE CASCADE;
ALTER TABLE public.sumup_catalog_runs ADD CONSTRAINT sumup_catalog_runs_merchant_code_fkey FOREIGN KEY (merchant_code) REFERENCES public.sumup_merchants(merchant_code) ON UPDATE CASCADE;

ALTER TABLE public.sumup_catalog_runs DROP CONSTRAINT IF EXISTS sumup_catalog_runs_kind_check;
ALTER TABLE public.sumup_catalog_runs ADD CONSTRAINT sumup_catalog_runs_kind_check CHECK (kind IN ('export','import','snapshot','butikspris_run'));

CREATE TABLE public.sumup_catalog_snapshot_rows (
  merchant_code text NOT NULL REFERENCES public.sumup_merchants(merchant_code) ON UPDATE CASCADE,
  item_id text NOT NULL,
  variant_id text NOT NULL,
  sku_norm text,
  sku_raw text,
  item_name text,
  barcode text,
  price text,
  tax_rate text,
  unit text,
  category text,
  raw jsonb NOT NULL,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  seen_at timestamptz NOT NULL DEFAULT now(),
  snapshot_id uuid NOT NULL,
  PRIMARY KEY (merchant_code, variant_id)
);
CREATE INDEX sumup_catalog_snapshot_rows_sku_idx ON public.sumup_catalog_snapshot_rows (merchant_code, sku_norm);
GRANT SELECT ON public.sumup_catalog_snapshot_rows TO authenticated;
GRANT ALL ON public.sumup_catalog_snapshot_rows TO service_role;
ALTER TABLE public.sumup_catalog_snapshot_rows ENABLE ROW LEVEL SECURITY;
CREATE POLICY sumup_catalog_snapshot_rows_admin_read ON public.sumup_catalog_snapshot_rows FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()),'admin')) OR (select public.is_platform_admin((select auth.uid()))));

-- Atomic replacement of one merchant's snapshot plus its run row.
CREATE OR REPLACE FUNCTION public.sumup_catalog_snapshot_replace(_merchant_code text, _rows jsonb, _details jsonb, _file_sha256 text, _actor text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE sid uuid := gen_random_uuid(); rid uuid; t timestamptz := now();
BEGIN
  IF _actor NOT IN ('robot','panel') THEN RAISE EXCEPTION 'Ogiltig aktör'; END IF;
  IF NOT EXISTS (SELECT 1 FROM sumup_merchants WHERE merchant_code=_merchant_code) THEN RAISE EXCEPTION 'Okänd profil'; END IF;
  CREATE TEMP TABLE _snap ON COMMIT DROP AS
    SELECT * FROM jsonb_to_recordset(coalesce(_rows,'[]'::jsonb)) AS x(item_id text, variant_id text, sku_norm text, sku_raw text, item_name text, barcode text, price text, tax_rate text, unit text, category text, raw jsonb);
  DELETE FROM sumup_catalog_snapshot_rows s WHERE s.merchant_code=_merchant_code AND NOT EXISTS (SELECT 1 FROM _snap n WHERE n.variant_id=s.variant_id);
  INSERT INTO sumup_catalog_snapshot_rows(merchant_code,item_id,variant_id,sku_norm,sku_raw,item_name,barcode,price,tax_rate,unit,category,raw,first_seen_at,seen_at,snapshot_id)
    SELECT _merchant_code,item_id,variant_id,sku_norm,sku_raw,item_name,barcode,price,tax_rate,unit,category,raw,t,t,sid FROM _snap
  ON CONFLICT (merchant_code, variant_id) DO UPDATE SET item_id=excluded.item_id, sku_norm=excluded.sku_norm, sku_raw=excluded.sku_raw, item_name=excluded.item_name,
    barcode=excluded.barcode, price=excluded.price, tax_rate=excluded.tax_rate, unit=excluded.unit, category=excluded.category, raw=excluded.raw, seen_at=t, snapshot_id=sid;
  DROP TABLE _snap;
  INSERT INTO sumup_catalog_runs(merchant_code,kind,status,rows,file_sha256,actor,started_at,finished_at,details)
    VALUES (_merchant_code,'snapshot','ok',jsonb_array_length(coalesce(_rows,'[]'::jsonb)),_file_sha256,_actor,t,now(),_details || jsonb_build_object('snapshot_id',sid))
    RETURNING id INTO rid;
  RETURN jsonb_build_object('snapshot_id',sid,'run_id',rid);
END $$;
REVOKE EXECUTE ON FUNCTION public.sumup_catalog_snapshot_replace(text,jsonb,jsonb,text,text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sumup_catalog_snapshot_replace(text,jsonb,jsonb,text,text) TO service_role;

CREATE OR REPLACE FUNCTION public.sumup_catalog_snapshot_replace_panel(_merchant_code text, _rows jsonb, _details jsonb, _file_sha256 text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (coalesce(has_role((select auth.uid()),'admin'),false) OR coalesce(is_platform_admin((select auth.uid())),false)) THEN RAISE EXCEPTION 'Endast administratör'; END IF;
  RETURN sumup_catalog_snapshot_replace(_merchant_code, _rows, coalesce(_details,'{}'::jsonb) || jsonb_build_object('user_id',(select auth.uid())), _file_sha256, 'panel');
END $$;
REVOKE EXECUTE ON FUNCTION public.sumup_catalog_snapshot_replace_panel(text,jsonb,jsonb,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.sumup_catalog_snapshot_replace_panel(text,jsonb,jsonb,text) TO authenticated, service_role;

-- Failed export/snapshot attempts from the robot are logged by the edge function (service role); panel export logging stays as is.