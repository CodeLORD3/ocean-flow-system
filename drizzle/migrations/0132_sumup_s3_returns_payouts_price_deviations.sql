ALTER TABLE public.pos_transactions ADD COLUMN refund_source text;
ALTER TABLE public.pos_transaction_items ADD COLUMN list_price_ore integer, ADD COLUMN price_deviation_ore integer;
ALTER TABLE public.daily_reports ADD COLUMN pos_chargebacks_minor bigint NOT NULL DEFAULT 0;
CREATE TABLE public.sumup_payouts(merchant_code text NOT NULL REFERENCES public.sumup_merchants(merchant_code),payout_id text NOT NULL,payout_date date NOT NULL,amount_minor bigint NOT NULL,fee_minor bigint NOT NULL,currency text NOT NULL,status text NOT NULL,transaction_count integer,raw jsonb NOT NULL DEFAULT '{}',fetched_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(merchant_code,payout_id));
GRANT SELECT ON public.sumup_payouts TO authenticated; GRANT ALL ON public.sumup_payouts TO service_role;
ALTER TABLE public.sumup_payouts ENABLE ROW LEVEL SECURITY;
CREATE POLICY sumup_payouts_read ON public.sumup_payouts FOR SELECT TO authenticated USING (((select has_role((select auth.uid()),'admin')) OR (select is_platform_admin((select auth.uid()))) OR (select has_role((select auth.uid()),'region_admin'))) AND merchant_code IN (SELECT merchant_code FROM sumup_merchants WHERE can_see_company(legal_entity_id) AND can_see_store(store_id)));
CREATE INDEX sumup_payouts_date_idx ON public.sumup_payouts(merchant_code,payout_date);
CREATE OR REPLACE FUNCTION public.sumup_price_deviates(_actual numeric,_list numeric) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT _list>0 AND (abs(_actual-_list)>_list*0.01 OR abs(_actual-_list)>100) $$;
REVOKE ALL ON FUNCTION public.sumup_price_deviates(numeric,numeric) FROM public,anon; GRANT EXECUTE ON FUNCTION public.sumup_price_deviates(numeric,numeric) TO authenticated,service_role;
CREATE FUNCTION public.sumup_original_sale(_merchant text,_sale jsonb,_at timestamptz) RETURNS uuid LANGUAGE plpgsql STABLE SET search_path=public AS $$
DECLARE ids uuid[]; refs text[]; skus text[];
BEGIN
 SELECT array_agg(DISTINCT v->>'reference') INTO refs FROM jsonb_array_elements(coalesce(_sale->'payments','[]')) v WHERE nullif(v->>'reference','') IS NOT NULL;
 SELECT array_agg(DISTINCT t.id) INTO ids FROM pos_transactions t JOIN sumup_events e ON e.transaction_id=t.id AND e.event_type='SALE' AND e.merchant_code=_merchant
 WHERE t.source='sumup' AND t.total_ore>0 AND NOT t.sumup_chargeback AND t.occurred_at<=_at AND (t.external_receipt_no=ANY(refs) OR EXISTS(SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(t.payment_details)='array' THEN t.payment_details ELSE coalesce(t.payment_details->'payments','[]') END) p WHERE p->>'reference'=ANY(refs)) OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(e.payload->'payments','[]')) p WHERE p->>'reference'=ANY(refs)));
 IF cardinality(ids)=1 THEN RETURN ids[1]; ELSIF cardinality(ids)>1 THEN RETURN NULL; END IF;
 SELECT array_agg(DISTINCT lower(v#>>'{references,sku}') ORDER BY lower(v#>>'{references,sku}')) INTO skus FROM jsonb_array_elements(coalesce(_sale->'items','[]')) v WHERE v->>'type'='CATALOG' AND nullif(v#>>'{references,sku}','') IS NOT NULL;
 IF skus IS NULL THEN RETURN NULL; END IF;
 SELECT array_agg(DISTINCT t.id) INTO ids FROM pos_transactions t JOIN sumup_events e ON e.transaction_id=t.id AND e.event_type='SALE' AND e.merchant_code=_merchant WHERE t.source='sumup' AND t.total_ore>0 AND NOT t.sumup_chargeback AND t.occurred_at BETWEEN _at-interval '30 days' AND _at AND skus=(SELECT array_agg(DISTINCT lower(v#>>'{references,sku}') ORDER BY lower(v#>>'{references,sku}')) FROM jsonb_array_elements(coalesce(e.payload->'items','[]')) v WHERE v->>'type'='CATALOG' AND nullif(v#>>'{references,sku}','') IS NOT NULL);
 IF cardinality(ids)=1 THEN RETURN ids[1]; END IF; RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.sumup_original_sale(text,jsonb,timestamptz) FROM public,anon,authenticated; GRANT EXECUTE ON FUNCTION public.sumup_original_sale(text,jsonb,timestamptz) TO service_role;
CREATE FUNCTION public.sumup_s3_transaction() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e sumup_events%rowtype;
BEGIN
 IF NEW.source<>'sumup' THEN RETURN NEW; END IF;
 SELECT * INTO e FROM sumup_events WHERE external_id=NEW.external_id AND event_type='SALE' AND merchant_code IN (SELECT merchant_code FROM sumup_merchants WHERE store_id=NEW.store_id AND legal_entity_id=NEW.legal_entity_id);
 IF FOUND THEN
 NEW.sumup_chargeback:=coalesce((e.payload->>'_sumup_chargeback')::boolean,false);
 IF NEW.total_ore<0 OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(e.payload->'payments','[]')) p WHERE p->>'type'='unreferenced_refund') THEN
 NEW.total_ore:=-abs(NEW.total_ore); NEW.reversed_transaction_id:=sumup_original_sale(e.merchant_code,e.payload,NEW.occurred_at); NEW.refund_source:='negative_sale';
 END IF;
 END IF; RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.sumup_s3_transaction() FROM public,anon,authenticated;
CREATE TRIGGER b_sumup_s3_transaction BEFORE INSERT ON public.pos_transactions FOR EACH ROW EXECUTE FUNCTION public.sumup_s3_transaction();
CREATE FUNCTION public.sumup_s3_item() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t pos_transactions%rowtype; country text; tz text; day date; price numeric; list_id uuid;
BEGIN
 SELECT * INTO t FROM pos_transactions WHERE id=NEW.transaction_id;
 IF t.source<>'sumup' THEN RETURN NEW; END IF;
 IF t.total_ore<0 AND t.reversed_transaction_id IS NULL THEN NEW.review_status:='retur_okopplad'; END IF;
 IF NEW.sumup_item_type<>'CATALOG' OR NEW.product_id IS NULL THEN RETURN NEW; END IF;
 SELECT s.country,coalesce(m.timezone,s.weather_timezone,'Europe/Stockholm') INTO country,tz FROM stores s LEFT JOIN sumup_events e ON e.transaction_id=t.id LEFT JOIN sumup_merchants m ON m.merchant_code=e.merchant_code WHERE s.id=t.store_id LIMIT 1;
 day:=(t.occurred_at AT TIME ZONE coalesce(tz,'Europe/Stockholm'))::date;
 SELECT id INTO list_id FROM pos_price_lists WHERE country_code=country AND is_active ORDER BY created_at DESC,id LIMIT 1;
 IF list_id IS NULL THEN RETURN NEW; END IF;
 SELECT price_inc_vat INTO price FROM pos_price_list_items WHERE price_list_id=list_id AND product_id=NEW.product_id AND (valid_from AT TIME ZONE coalesce(tz,'Europe/Stockholm'))::date<=day ORDER BY valid_from DESC,published_at DESC NULLS LAST LIMIT 1;
 IF price IS NULL OR price<=1 THEN RETURN NEW; END IF;
 SELECT coalesce((SELECT price_inc_vat FROM pos_store_price_overrides WHERE store_id=t.store_id AND product_id=NEW.product_id AND valid_from<=day AND (valid_to IS NULL OR valid_to>=day) ORDER BY valid_from DESC,id LIMIT 1),price) INTO price;
 NEW.list_price_ore:=round(price*100);
 IF sumup_price_deviates(NEW.unit_price_ore,NEW.list_price_ore) THEN NEW.price_deviation_ore:=NEW.unit_price_ore-NEW.list_price_ore; IF NEW.review_status='ok' THEN NEW.review_status:='prisavvikelse'; END IF; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.sumup_s3_item() FROM public,anon,authenticated;
CREATE TRIGGER sumup_s3_item BEFORE INSERT ON public.pos_transaction_items FOR EACH ROW EXECUTE FUNCTION public.sumup_s3_item();
CREATE FUNCTION public.sumup_process_refund(_merchant text,_refund jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE m sumup_merchants%rowtype; code text; tx uuid; original uuid; amount bigint; at_time timestamptz;
BEGIN
 SELECT * INTO STRICT m FROM sumup_merchants WHERE merchant_code=_merchant;
 code:=nullif(_refund->>'transaction_code',''); amount:=round(abs((_refund->>'amount')::numeric)*100); at_time:=(_refund->>'timestamp')::timestamptz;
 IF code IS NULL OR amount IS NULL OR at_time IS NULL OR _refund->>'currency' IS DISTINCT FROM m.currency OR coalesce(_refund->>'transaction_type',_refund->>'type')<>'REFUND' THEN RAISE EXCEPTION 'Ogiltig REFUND'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_merchant||':refund:'||code,0));
 SELECT id INTO tx FROM pos_transactions WHERE source='sumup' AND store_id=m.store_id AND legal_entity_id=m.legal_entity_id AND total_ore<0 AND (external_id='refund:'||code OR external_receipt_no=code OR EXISTS(SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(payment_details)='array' THEN payment_details ELSE coalesce(payment_details->'payments','[]') END) p WHERE p->>'reference'=code));
 IF tx IS NOT NULL THEN RETURN jsonb_build_object('status','duplikat','transaction_id',tx); END IF;
 original:=sumup_original_sale(_merchant,jsonb_build_object('payments',jsonb_build_array(jsonb_build_object('reference',code))),at_time);
 INSERT INTO pos_transactions(source,external_id,external_receipt_no,occurred_at,currency,total_ore,payment_method,payment_details,store_id,legal_entity_id,status,test_mode,refund_source,reversed_transaction_id) VALUES('sumup','refund:'||code,code,at_time,m.currency,-amount,'card',jsonb_build_object('payments',jsonb_build_array(jsonb_build_object('reference',code,'method','card','amount_minor',-amount))),m.store_id,m.legal_entity_id,'reversed',m.test_mode,'transactions_event',original) ON CONFLICT(source,external_id) DO NOTHING RETURNING id INTO tx;
 RETURN jsonb_build_object('status',CASE WHEN tx IS NULL THEN 'duplikat' ELSE 'bearbetad' END,'transaction_id',tx);
END $$;
REVOKE ALL ON FUNCTION public.sumup_process_refund(text,jsonb) FROM public,anon,authenticated; GRANT EXECUTE ON FUNCTION public.sumup_process_refund(text,jsonb) TO service_role;
DO $patch$
DECLARE def text; before text; after text;
BEGIN
 SELECT pg_get_functiondef('public.sumup_process_sale(uuid)'::regprocedure) INTO def; before:=def;
 def:=replace(def,'IF NOT is_return THEN FOR lot IN SELECT * FROM pos_fefo_lots(p.id,loc) LOOP', 'IF (SELECT sumup_chargeback FROM pos_transactions WHERE id=tx) THEN CONTINUE; END IF;
 IF is_return AND (SELECT reversed_transaction_id FROM pos_transactions WHERE id=tx) IS NOT NULL THEN
 FOR lot IN SELECT sm.lot_id,sm.unit_cost,sm.location_id, sum(abs(sm.quantity_kg)) as available FROM stock_movements sm JOIN pos_transaction_items oi ON oi.id=sm.reference_id WHERE sm.reference_type=''pos_transaction_item'' AND oi.transaction_id=(SELECT reversed_transaction_id FROM pos_transactions WHERE id=tx) AND oi.product_id=p.id AND sm.quantity_kg<0 AND sm.lot_id IS NOT NULL GROUP BY sm.lot_id,sm.unit_cost,sm.location_id ORDER BY sm.lot_id LOOP
 EXIT WHEN rest<=0; take_qty:=least(rest,lot.available); IF take_qty<=0 THEN CONTINUE; END IF;
 INSERT INTO stock_movements(product_id,location_id,lot_id,movement_type,quantity_kg,quantity_pieces,unit_cost,reference_type,reference_id,note) VALUES(p.id,lot.location_id,lot.lot_id,''forsaljning'',take_qty,CASE WHEN u=''st'' THEN round(take_qty) END,lot.unit_cost,''pos_transaction_item'',iid,''Retur SumUp SALE ''||e.external_id) RETURNING id INTO mv;
 moves:=moves+1; IF first_mv IS NULL THEN first_mv:=mv; first_lot:=lot.lot_id; END IF; rest:=rest-take_qty;
 END LOOP;
 END IF;
 IF NOT is_return THEN FOR lot IN SELECT * FROM pos_fefo_lots(p.id,loc) LOOP');
 IF def=before THEN RAISE EXCEPTION 'SALE patch marker missing'; END IF; EXECUTE def;
 SELECT pg_get_functiondef('public.pos_day_summary(uuid,date)'::regprocedure) INTO def; before:=def;
 def:=replace(def,'sales as (select * from tx where status = ''completed'')','sales as (select * from tx where status IN (''completed'',''reversed'') AND NOT sumup_chargeback)');
 def:=replace(def,'''gross_sales'',','''pos_chargebacks_minor'', coalesce((select sum(abs(total_ore)) from tx where source=''sumup'' AND sumup_chargeback),0), ''gross_sales'',');
 IF def=before THEN RAISE EXCEPTION 'Day summary patch marker missing'; END IF; EXECUTE def;
 SELECT pg_get_functiondef('public.sumup_seller_report(text,date,date)'::regprocedure) INTO def; before:=def;
 def:=replace(def,'coalesce(sum(discount_ore),0) as discount_minor,','count(*) FILTER(WHERE price_deviation_ore IS NOT NULL) as price_change_count, coalesce(sum(price_deviation_ore),0) as price_change_minor, coalesce(sum(discount_ore),0) as discount_minor,');
 def:=replace(def,'coalesce(l.discount_minor,0) as discount_minor,','coalesce(l.price_change_count,0) as price_change_count, coalesce(l.price_change_minor,0) as price_change_minor, coalesce(l.discount_minor,0) as discount_minor,');
 def:=replace(def,'''discount_minor'',coalesce((SELECT sum(discount_minor) FROM line_sums),0),','''price_change_count'',coalesce((SELECT sum(price_change_count) FROM line_sums),0),''price_change_minor'',coalesce((SELECT sum(price_change_minor) FROM line_sums),0),''discount_minor'',coalesce((SELECT sum(discount_minor) FROM line_sums),0),');
 IF def=before THEN RAISE EXCEPTION 'Seller patch marker missing'; END IF; EXECUTE def;
END $patch$;
CREATE FUNCTION public.sumup_report_chargebacks() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 SELECT coalesce(sum(abs(t.total_ore)),0) INTO NEW.pos_chargebacks_minor FROM pos_transactions t WHERE t.store_id=NEW.store_id AND t.source='sumup' AND t.sumup_chargeback AND NOT t.test_mode AND (t.occurred_at AT TIME ZONE coalesce((SELECT weather_timezone FROM stores WHERE id=NEW.store_id),'Europe/Stockholm'))::date=NEW.report_date; RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.sumup_report_chargebacks() FROM public,anon,authenticated;
CREATE TRIGGER sumup_report_chargebacks BEFORE INSERT OR UPDATE ON public.daily_reports FOR EACH ROW EXECUTE FUNCTION public.sumup_report_chargebacks();