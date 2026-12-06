ALTER TABLE public.sumup_merchants ADD COLUMN api_key_env text NOT NULL DEFAULT 'SUMUP_API_KEY', ADD COLUMN timezone text NOT NULL DEFAULT 'Europe/Stockholm', ADD COLUMN external_payment_means text NOT NULL DEFAULT 'external';
UPDATE public.sumup_merchants SET api_key_env='SUMUP_API_KEY',timezone='Europe/Zurich',external_payment_means='external' WHERE merchant_code IN ('MCNGCU6L','MKC571XH');
INSERT INTO public.sumup_merchants(merchant_code,store_id,legal_entity_id,currency,timezone,external_payment_means,api_key_env,label,test_mode,active,sales_sync_from) VALUES('MRH1WK0Q','4d208dcf-cfc0-4724-b2bd-80e72a8337c8','fsab-se','SEK','Europe/Stockholm','swish','SUMUP_API_KEY_MRH1WK0Q','Eriksberg (FSAB) pilot',true,false,now());
CREATE OR REPLACE FUNCTION public.sumup_sale_financials(s jsonb, external_means text) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE payments jsonb; main text; paid numeric; gross numeric; tips numeric:=0; rounding numeric:=0; warning text; vat jsonb;
BEGIN
 gross:=(s#>>'{price,gross_amount}')::numeric;
 SELECT coalesce(jsonb_agg(v || jsonb_build_object('method',CASE v->>'method' WHEN 'external' THEN external_means WHEN 'apple_pay' THEN 'card' WHEN 'google_pay' THEN 'card' WHEN 'apm' THEN CASE WHEN v->>'apm_type'='twint' THEN 'twint' ELSE 'other' END WHEN 'whatsapp_pay' THEN 'other' WHEN 'card' THEN 'card' WHEN 'cash' THEN 'cash' WHEN 'gift_card' THEN 'gift_card' ELSE 'other' END,'amount_minor',(v->>'amount')::numeric)),'[]') INTO payments FROM jsonb_array_elements(coalesce(s->'payments','[]')) v WHERE v->>'status'='SUCCESSFUL';
 SELECT v->>'method' INTO main FROM jsonb_array_elements(payments) v ORDER BY abs((v->>'amount_minor')::numeric) DESC LIMIT 1;
 SELECT coalesce(sum((v->>'amount_minor')::numeric),0) INTO paid FROM jsonb_array_elements(payments) v;
 IF gross>=0 AND paid>gross THEN tips:=paid-gross;
 ELSIF gross>=0 AND paid<gross AND gross-paid<100 AND EXISTS(SELECT 1 FROM jsonb_array_elements(payments) v WHERE v->>'method'='cash') THEN rounding:=paid-gross;
 ELSIF paid<>gross THEN warning:='betalningsavvikelse: '||(paid-gross)||' minsta enheter'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('rate',rate,'net',net,'vat',vat_amount,'gross',gross_amount) ORDER BY rate),'[]') INTO vat FROM (SELECT (v->>'percentage')::numeric/100000 rate,sum(coalesce((v->>'net_amount')::numeric,0)) net,sum(coalesce((v->>'tax_amount')::numeric,0)) vat_amount,sum(coalesce((v->>'gross_amount')::numeric,0)) gross_amount FROM jsonb_array_elements(coalesce(s#>'{price,taxes}','[]')) v GROUP BY 1) a;
 RETURN jsonb_build_object('payment_method',coalesce(main,'other'),'payment_details',jsonb_build_object('payments',payments,'tips_minor',tips,'rounding_minor',rounding),'vat_breakdown',vat,'last_error',warning);
END $$;
REVOKE ALL ON FUNCTION public.sumup_sale_financials(jsonb,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sumup_sale_financials(jsonb,text) TO service_role;
DO $patch$
DECLARE def text;
BEGIN
 SELECT pg_get_functiondef('public.sumup_process_sale(uuid)'::regprocedure) INTO def;
 def:=replace(def,'DECLARE e sumup_events%rowtype;','DECLARE financial jsonb; payment_warning text; e sumup_events%rowtype;');
 def:=replace(def,'total:=(s#>>''{price,gross_amount}'')::integer;','total:=(s#>>''{price,gross_amount}'')::integer; financial:=sumup_sale_financials(s,m.external_payment_means); payment_warning:=financial->>''last_error'';');
 def:=regexp_replace(def,'method:=CASE pay->>''method''.*?END;','method:=financial->>''payment_method'';','n');
 def:=replace(def,'coalesce((SELECT jsonb_agg(jsonb_build_object(''rate'',(v->>''percentage'')::numeric/100000,''vat'',(v->>''tax_amount'')::numeric,''net'',(v->>''net_amount'')::numeric,''gross'',(v->>''gross_amount'')::numeric)) FROM jsonb_array_elements(coalesce(s#>''{price,taxes}'',''[]'')) v),''[]''),method,coalesce(s->''payments'',''[]'')','financial->''vat_breakdown'',method,financial->''payment_details''');
 def:=replace(def,'END,e.test_mode) RETURNING id INTO tx','END,(e.test_mode OR m.test_mode)) RETURNING id INTO tx');
 def:=replace(def,'SELECT id INTO loc FROM storage_locations WHERE store_id=m.store_id AND location_type=''butik'' AND active AND parent_location_id IS NULL ORDER BY id LIMIT 1;','SELECT inventory_location_id INTO loc FROM stores WHERE id=m.store_id;');
 def:=replace(def,'ELSE ''ok'' END;','WHEN loc IS NULL AND NOT (e.test_mode OR m.test_mode) THEN ''lager_saknas'' ELSE ''ok'' END; IF s->>''tax_mode''=''NO_TAX'' OR jsonb_array_length(coalesce(r#>''{price,taxes_final}'',''[]''))=0 THEN review:=''moms_saknas''; END IF;');
 def:=replace(def,'IF e.test_mode OR p.id IS NULL','IF (e.test_mode OR m.test_mode) OR loc IS NULL OR p.id IS NULL');
 def:=replace(def,'IF loc IS NULL THEN RAISE EXCEPTION ''Butik saknar försäljningslager''; END IF;','');
 def:=replace(def,'coalesce((r#>>''{price,taxes_final,0,percentage}'')::numeric/100000,0)','CASE WHEN s->>''tax_mode''=''NO_TAX'' THEN 0 ELSE coalesce((r#>>''{price,taxes_final,0,percentage}'')::numeric/100000,0) END');
 def:=replace(def,'last_error=CASE WHEN unknown_count>0 THEN ''okand_enhet: ''||unknown_count||'' rader'' ELSE NULL END','last_error=nullif(concat_ws(''; '',payment_warning,CASE WHEN unknown_count>0 THEN ''okand_enhet: ''||unknown_count||'' rader'' END),'''')');
 EXECUTE def;
END $patch$;
CREATE OR REPLACE FUNCTION public.sumup_sales_today_statistics() RETURNS TABLE(store_id uuid,total_rows bigint,custom_rows bigint,unmatched_rows bigint) LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
 SELECT t.store_id,count(*),count(*) FILTER (WHERE i.sumup_item_type='CUSTOM'),count(*) FILTER (WHERE i.review_status IN ('okopplad','okand_enhet','moms_saknas','lager_saknas'))
 FROM pos_transaction_items i JOIN pos_transactions t ON t.id=i.transaction_id JOIN stores b ON b.id=t.store_id
 WHERE t.source='sumup' AND NOT t.test_mode AND i.quantity_source='sales_api'
 AND (t.occurred_at AT TIME ZONE coalesce(b.weather_timezone,'Europe/Stockholm'))::date=(now() AT TIME ZONE coalesce(b.weather_timezone,'Europe/Stockholm'))::date GROUP BY t.store_id
$$;
CREATE OR REPLACE FUNCTION public.sumup_report_payments(details jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT CASE WHEN jsonb_typeof(details)='array' THEN details WHEN jsonb_typeof(details->'payments')='array' THEN details->'payments' ELSE '[]'::jsonb END $$;
DO $patch$
DECLARE def text;
BEGIN
 SELECT pg_get_functiondef('public.pos_day_summary(uuid,date)'::regprocedure) INTO def;
 def:=replace(def,'and t.parked = false','and t.parked = false and coalesce(t.test_mode,false)=false');
 def:=replace(def,'''Europe/Stockholm''','coalesce((select weather_timezone from stores where id=_store_id),''Europe/Stockholm'')');
 def:=replace(def,'case when jsonb_typeof(t.payment_details) = ''array'' then t.payment_details else ''[]''::jsonb end','sumup_report_payments(t.payment_details)');
 def:=replace(def,'(p->>''amount_ore'')::numeric','(p->>''amount_ore'')::numeric,(p->>''amount_minor'')::numeric,(p->>''amount'')::numeric');
 def:=replace(def,'(v->>''vat_ore'')::numeric, 0','(v->>''vat_ore'')::numeric,(v->>''vat'')::numeric, 0');
 def:=replace(def,'(v->>''net_ore'')::numeric, 0','(v->>''net_ore'')::numeric,(v->>''net'')::numeric, 0');
 EXECUTE def;
 SELECT pg_get_functiondef('public.daily_report_fill_pos(uuid,date)'::regprocedure) INTO def;
 def:=replace(def,'''Europe/Stockholm''','coalesce((select weather_timezone from stores where id=_store_id),''Europe/Stockholm'')');
 def:=replace(def,'(e->>''vat'')::numeric vat','CASE WHEN tx.source=''sumup'' THEN (e->>''vat'')::numeric/100.0 ELSE (e->>''vat'')::numeric END vat');
 def:=replace(def,'case when jsonb_typeof(tx.payment_details)=''array'' then tx.payment_details else ''[]''::jsonb end','sumup_report_payments(tx.payment_details)');
 def:=replace(def,'(e->>''amount_minor'')::numeric, tx.total_ore','(e->>''amount_minor'')::numeric,(e->>''amount_ore'')::numeric,(e->>''amount'')::numeric, tx.total_ore');
 def:=replace(def,'where m.store_id = _store_id)', 'where m.store_id = _store_id AND NOT m.test_mode)');
 EXECUTE def;
END $patch$;
CREATE OR REPLACE FUNCTION public.sumup_save_merchant(_row jsonb,_confirm_nimpos boolean DEFAULT false) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE b stores%rowtype; code text; env_name text; zone text;
BEGIN
 IF NOT (coalesce(has_role((select auth.uid()),'admin'),false) OR coalesce(is_platform_admin((select auth.uid())),false)) THEN RAISE EXCEPTION 'Endast administratör'; END IF;
 SELECT * INTO STRICT b FROM stores WHERE id=(_row->>'store_id')::uuid AND pos_enabled;
 code:=trim(_row->>'merchant_code'); env_name:=trim(_row->>'api_key_env'); zone:=coalesce(b.weather_timezone,'Europe/Stockholm');
 IF code IS NULL OR code !~ '^[A-Z0-9]{1,64}$' OR env_name IS NULL OR env_name !~ '^[A-Za-z_][A-Za-z0-9_]{0,255}$' OR _row->>'external_payment_means' NOT IN ('swish','external','other') OR _row->>'sales_sync_from' IS NULL THEN RAISE EXCEPTION 'Ogiltig profil'; END IF;
 IF coalesce((_row->>'active')::boolean,false) AND EXISTS(SELECT 1 FROM nimpos_store_map WHERE store_id=b.id AND active) THEN
 IF NOT _confirm_nimpos THEN RAISE EXCEPTION 'nimpos_confirmation_required'; END IF;
 UPDATE nimpos_store_map SET active=false WHERE store_id=b.id AND active;
 END IF;
 IF coalesce((_row->>'active')::boolean,false) AND EXISTS(SELECT 1 FROM sumup_merchants WHERE store_id=b.id AND active AND merchant_code<>code) THEN RAISE EXCEPTION 'Butiken har redan en aktiv SumUp-profil'; END IF;
 INSERT INTO sumup_merchants(merchant_code,label,store_id,legal_entity_id,currency,timezone,api_key_env,external_payment_means,sales_sync_from,test_mode,active)
 VALUES(code,nullif(trim(_row->>'label'),''),b.id,b.legal_entity_id,coalesce(b.currency,'SEK'),zone,env_name,_row->>'external_payment_means',(_row->>'sales_sync_from')::timestamptz,coalesce((_row->>'test_mode')::boolean,true),coalesce((_row->>'active')::boolean,false))
 ON CONFLICT(merchant_code) DO UPDATE SET label=excluded.label,store_id=excluded.store_id,legal_entity_id=excluded.legal_entity_id,currency=excluded.currency,timezone=excluded.timezone,api_key_env=excluded.api_key_env,external_payment_means=excluded.external_payment_means,sales_sync_from=excluded.sales_sync_from,test_mode=excluded.test_mode,active=excluded.active;
 RETURN code;
END $$;
REVOKE ALL ON FUNCTION public.sumup_save_merchant(jsonb,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sumup_save_merchant(jsonb,boolean) TO authenticated,service_role;