CREATE TABLE public.sumup_cashiers (
 merchant_code text NOT NULL REFERENCES public.sumup_merchants(merchant_code), user_id text NOT NULL,
 label text, staff_id uuid REFERENCES public.staff(id), shared boolean NOT NULL DEFAULT false,
 first_seen_at timestamptz NOT NULL, last_seen_at timestamptz NOT NULL, sale_count bigint NOT NULL DEFAULT 0,
 updated_by uuid, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(merchant_code,user_id),
 CONSTRAINT sumup_cashiers_shared_person CHECK (NOT shared OR staff_id IS NULL)
);
GRANT SELECT ON public.sumup_cashiers TO authenticated;
GRANT ALL ON public.sumup_cashiers TO service_role;
ALTER TABLE public.sumup_cashiers ENABLE ROW LEVEL SECURITY;
CREATE INDEX sumup_cashiers_staff_idx ON public.sumup_cashiers(staff_id);
CREATE INDEX sumup_cashiers_updater_idx ON public.sumup_cashiers(updated_by);
CREATE INDEX IF NOT EXISTS sumup_events_sale_transaction_idx ON public.sumup_events(transaction_id,merchant_code) WHERE event_type='SALE';
CREATE POLICY sumup_cashiers_read ON public.sumup_cashiers FOR SELECT TO authenticated USING (
 ((select public.has_role((select auth.uid()),'admin')) OR (select public.is_platform_admin((select auth.uid()))) OR (select public.has_role((select auth.uid()),'region_admin')))
 AND merchant_code IN (SELECT m.merchant_code FROM public.sumup_merchants m WHERE public.can_see_company(m.legal_entity_id) AND public.can_see_store(m.store_id))
);
INSERT INTO public.sumup_cashiers(merchant_code,user_id,first_seen_at,last_seen_at,sale_count)
 SELECT e.merchant_code,t.external_cashier,min(t.occurred_at),max(t.occurred_at),count(*)
 FROM public.pos_transactions t JOIN public.sumup_events e ON e.transaction_id=t.id AND e.event_type='SALE'
 WHERE t.source='sumup' AND nullif(trim(t.external_cashier),'') IS NOT NULL GROUP BY e.merchant_code,t.external_cashier;

-- The legacy foreign key references pos_cashiers. Keep that rule for non-SumUp
-- transactions; SumUp SALE's person identifier is staff.id instead.
ALTER TABLE public.pos_transactions DROP CONSTRAINT pos_transactions_cashier_id_fkey;
CREATE FUNCTION public.pos_transaction_cashier_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.cashier_id IS NOT NULL THEN
  IF NEW.source='sumup' THEN
   IF NOT EXISTS(SELECT 1 FROM staff s WHERE s.id=NEW.cashier_id AND s.store_id=NEW.store_id AND s.legal_entity_id=NEW.legal_entity_id) THEN RAISE EXCEPTION 'Kassör tillhör inte butik och bolag' USING ERRCODE='23503'; END IF;
  ELSIF NOT EXISTS(SELECT 1 FROM pos_cashiers c WHERE c.id=NEW.cashier_id) THEN RAISE EXCEPTION 'Kassör saknas' USING ERRCODE='23503'; END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.pos_transaction_cashier_guard() FROM public,anon,authenticated;
CREATE TRIGGER pos_transaction_cashier_guard BEFORE INSERT OR UPDATE OF cashier_id,source,store_id,legal_entity_id ON public.pos_transactions FOR EACH ROW EXECUTE FUNCTION public.pos_transaction_cashier_guard();
CREATE FUNCTION public.sumup_register_cashier() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE code text; mapped uuid;
BEGIN
 IF NEW.source<>'sumup' OR nullif(trim(NEW.external_cashier),'') IS NULL THEN RETURN NEW; END IF;
 SELECT e.merchant_code INTO code FROM sumup_events e JOIN sumup_merchants m ON m.merchant_code=e.merchant_code
 WHERE e.external_id=NEW.external_id AND e.event_type='SALE' AND m.store_id=NEW.store_id AND m.legal_entity_id=NEW.legal_entity_id;
 IF code IS NULL THEN RETURN NEW; END IF;
 INSERT INTO sumup_cashiers(merchant_code,user_id,first_seen_at,last_seen_at,sale_count)
 VALUES(code,NEW.external_cashier,NEW.occurred_at,NEW.occurred_at,1)
 ON CONFLICT(merchant_code,user_id) DO UPDATE SET first_seen_at=least(sumup_cashiers.first_seen_at,EXCLUDED.first_seen_at),last_seen_at=greatest(sumup_cashiers.last_seen_at,EXCLUDED.last_seen_at),sale_count=sumup_cashiers.sale_count+1;
 SELECT c.staff_id INTO mapped FROM sumup_cashiers c WHERE c.merchant_code=code AND c.user_id=NEW.external_cashier AND NOT c.shared;
 NEW.cashier_id:=mapped;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.sumup_register_cashier() FROM public,anon,authenticated;
-- This runs before the conditional reference guard and within process_sale's transaction.
CREATE TRIGGER a_sumup_register_cashier BEFORE INSERT ON public.pos_transactions FOR EACH ROW EXECUTE FUNCTION public.sumup_register_cashier();
CREATE FUNCTION public.sumup_cashier_admin(_merchant_code text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m sumup_merchants%rowtype;
BEGIN
 IF auth.uid() IS NULL OR NOT (has_role(auth.uid(),'admin') OR is_platform_admin(auth.uid())) THEN RAISE EXCEPTION 'Endast administratör' USING ERRCODE='42501'; END IF;
 SELECT * INTO m FROM sumup_merchants WHERE merchant_code=_merchant_code;
 IF NOT FOUND OR NOT can_see_company(m.legal_entity_id) OR NOT can_see_store(m.store_id) THEN RAISE EXCEPTION 'Ingen åtkomst till profilen' USING ERRCODE='42501'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.sumup_cashier_admin(text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.sumup_cashier_admin(text) TO authenticated,service_role;
CREATE FUNCTION public.sumup_cashier_set(_merchant_code text,_user_id text,_staff_id uuid,_shared boolean,_label text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m sumup_merchants%rowtype; cleared integer:=0;
BEGIN
 PERFORM sumup_cashier_admin(_merchant_code);
 SELECT * INTO m FROM sumup_merchants WHERE merchant_code=_merchant_code;
 IF _shared IS NULL OR length(_user_id)>255 OR nullif(trim(_user_id),'') IS NULL OR length(coalesce(_label,''))>255 THEN RAISE EXCEPTION 'Ogiltig kassör'; END IF;
 IF _shared AND _staff_id IS NOT NULL THEN RAISE EXCEPTION 'Delad kassa kan inte kopplas till person'; END IF;
 IF _staff_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM staff WHERE id=_staff_id AND store_id=m.store_id AND legal_entity_id=m.legal_entity_id) THEN RAISE EXCEPTION 'Person tillhör inte profilens butik och bolag'; END IF;
 UPDATE sumup_cashiers SET staff_id=_staff_id,shared=_shared,label=nullif(trim(_label),''),updated_by=auth.uid(),updated_at=now() WHERE merchant_code=_merchant_code AND user_id=_user_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Kassör saknas'; END IF;
 -- Clearing or changing a link never leaves historical sales on a wrong person.
 UPDATE pos_transactions t SET cashier_id=NULL FROM sumup_events e WHERE e.transaction_id=t.id AND e.event_type='SALE' AND e.merchant_code=_merchant_code AND t.source='sumup' AND t.external_cashier=_user_id AND t.cashier_id IS NOT NULL AND t.cashier_id IS DISTINCT FROM _staff_id;
 GET DIAGNOSTICS cleared=ROW_COUNT;
 RETURN jsonb_build_object('cleared',cleared);
END $$;
REVOKE ALL ON FUNCTION public.sumup_cashier_set(text,text,uuid,boolean,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.sumup_cashier_set(text,text,uuid,boolean,text) TO authenticated,service_role;
CREATE FUNCTION public.sumup_cashier_backfill(_merchant_code text,_user_id text) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE mapped uuid; n integer;
BEGIN
 PERFORM sumup_cashier_admin(_merchant_code);
 SELECT staff_id INTO mapped FROM sumup_cashiers WHERE merchant_code=_merchant_code AND user_id=_user_id AND NOT shared;
 IF mapped IS NULL THEN RETURN 0; END IF;
 UPDATE pos_transactions t SET cashier_id=mapped FROM sumup_events e WHERE e.transaction_id=t.id AND e.event_type='SALE' AND e.merchant_code=_merchant_code AND t.source='sumup' AND t.external_cashier=_user_id AND t.cashier_id IS NULL;
 GET DIAGNOSTICS n=ROW_COUNT; RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.sumup_cashier_backfill(text,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.sumup_cashier_backfill(text,text) TO authenticated,service_role;
CREATE FUNCTION public.sumup_seller_access() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE elevated boolean;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Logga in' USING ERRCODE='42501'; END IF;
 elevated:=has_role(auth.uid(),'admin') OR is_platform_admin(auth.uid()) OR has_role(auth.uid(),'region_admin');
 RETURN jsonb_build_object('all',elevated,'own',EXISTS(SELECT 1 FROM sumup_cashiers c JOIN staff s ON s.id=c.staff_id WHERE s.user_id=auth.uid() AND NOT c.shared));
END $$;
REVOKE ALL ON FUNCTION public.sumup_seller_access() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.sumup_seller_access() TO authenticated,service_role;
CREATE FUNCTION public.sumup_seller_report(_merchant_code text,_from date,_to date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE m sumup_merchants%rowtype; elevated boolean; result jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Logga in' USING ERRCODE='42501'; END IF;
 IF _from IS NULL OR _to IS NULL OR _from>_to OR _to-_from>366 THEN RAISE EXCEPTION 'Välj högst ett år'; END IF;
 SELECT * INTO m FROM sumup_merchants WHERE merchant_code=_merchant_code;
 IF NOT FOUND OR NOT can_see_company(m.legal_entity_id) OR NOT can_see_store(m.store_id) THEN RAISE EXCEPTION 'Ingen åtkomst till profilen' USING ERRCODE='42501'; END IF;
 elevated:=has_role(auth.uid(),'admin') OR is_platform_admin(auth.uid()) OR has_role(auth.uid(),'region_admin');
 WITH tx AS (
 SELECT t.*,coalesce(t.external_cashier,'') as seller_key,
 CASE WHEN t.sumup_chargeback THEN -abs(t.total_ore) ELSE t.total_ore END as signed_total
 FROM pos_transactions t JOIN sumup_events e ON e.transaction_id=t.id AND e.event_type='SALE' AND e.merchant_code=_merchant_code
 WHERE t.source='sumup' AND NOT t.test_mode AND NOT t.parked AND t.store_id=m.store_id AND t.legal_entity_id=m.legal_entity_id
 AND t.occurred_at >= (_from::timestamp AT TIME ZONE m.timezone) AND t.occurred_at < ((_to+1)::timestamp AT TIME ZONE m.timezone)
 AND (elevated OR EXISTS(SELECT 1 FROM staff s WHERE s.id=t.cashier_id AND s.user_id=auth.uid()))
 ), money AS (
 SELECT seller_key,count(*) as receipts,sum(signed_total) as sales_minor,
 count(*) FILTER(WHERE total_ore<0 OR sumup_chargeback) as return_count,
 coalesce(sum(abs(total_ore)) FILTER(WHERE total_ore<0 OR sumup_chargeback),0) as return_minor FROM tx GROUP BY seller_key
 ), lines AS (
 SELECT tx.seller_key,i.* FROM tx JOIN pos_transaction_items i ON i.transaction_id=tx.id
 ), line_sums AS (
 SELECT seller_key,count(*) as line_count,count(*) FILTER(WHERE product_id IS NULL) as unmapped_lines,
 coalesce(sum(discount_ore),0) as discount_minor,
 coalesce(sum(line_total_ore) FILTER(WHERE sumup_item_type='CUSTOM'),0) as custom_minor FROM lines GROUP BY seller_key
 ), products_agg AS (
 SELECT seller_key,product_id,max(coalesce(p.name,l.product_name)) as name,l.unit,sum(l.quantity) as quantity
 FROM lines l LEFT JOIN products p ON p.id=l.product_id WHERE l.product_id IS NOT NULL GROUP BY seller_key,product_id,l.unit
 ), ranked AS (
 SELECT *,row_number() OVER(PARTITION BY seller_key,unit ORDER BY quantity DESC,product_id) as rank FROM products_agg
 ), product_json AS (
 SELECT seller_key,coalesce(jsonb_agg(jsonb_build_object('product_id',product_id,'name',name,'unit',unit,'quantity',quantity) ORDER BY quantity DESC,product_id) FILTER(WHERE unit='kg' AND rank<=15),'[]') as kg,
 coalesce(jsonb_agg(jsonb_build_object('product_id',product_id,'name',name,'unit',unit,'quantity',quantity) ORDER BY quantity DESC,product_id) FILTER(WHERE unit<>'kg' AND rank<=15),'[]') as pieces FROM ranked GROUP BY seller_key
 ), report AS (
 SELECT a.seller_key as user_id,
 CASE WHEN c.shared THEN coalesce(nullif(c.label,''),'Delad kassa') WHEN s.id IS NOT NULL THEN concat_ws(' ',s.first_name,s.last_name) WHEN c.label IS NOT NULL THEN c.label ELSE 'Okopplad kassör '||left(a.seller_key,8) END as name,
 a.receipts,a.sales_minor,round(a.sales_minor::numeric/nullif(a.receipts,0),2) as average_minor,a.return_count,a.return_minor,
 coalesce(l.discount_minor,0) as discount_minor,coalesce(l.custom_minor,0) as custom_minor,
 coalesce(round(l.custom_minor::numeric*100/nullif(a.sales_minor,0),4),0) as custom_pct,
 coalesce(l.line_count,0) as line_count,coalesce(l.unmapped_lines,0) as unmapped_lines,
 coalesce(round(l.unmapped_lines::numeric*100/nullif(l.line_count,0),4),0) as unmapped_pct,
 coalesce(p.kg,'[]') as kg,coalesce(p.pieces,'[]') as pieces
 FROM money a LEFT JOIN line_sums l USING(seller_key) LEFT JOIN product_json p USING(seller_key)
 LEFT JOIN sumup_cashiers c ON c.merchant_code=_merchant_code AND c.user_id=a.seller_key
 LEFT JOIN staff s ON s.id=c.staff_id
 )
 SELECT jsonb_build_object('merchant_code',_merchant_code,'currency',m.currency,'from',_from,'to',_to,'all',elevated,
 'rows',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.sales_minor DESC,r.user_id) FROM report r),'[]'),
 'totals',jsonb_build_object('receipts',coalesce((SELECT sum(receipts) FROM money),0),'sales_minor',coalesce((SELECT sum(sales_minor) FROM money),0),
 'average_minor',coalesce((SELECT round(sum(sales_minor)::numeric/nullif(sum(receipts),0),2) FROM money),0),
 'return_count',coalesce((SELECT sum(return_count) FROM money),0),'return_minor',coalesce((SELECT sum(return_minor) FROM money),0),
 'discount_minor',coalesce((SELECT sum(discount_minor) FROM line_sums),0),'custom_minor',coalesce((SELECT sum(custom_minor) FROM line_sums),0),
 'custom_pct',coalesce((SELECT round((SELECT sum(custom_minor) FROM line_sums)::numeric*100/nullif(sum(sales_minor),0),4) FROM money),0),
 'line_count',coalesce((SELECT sum(line_count) FROM line_sums),0),'unmapped_lines',coalesce((SELECT sum(unmapped_lines) FROM line_sums),0),
 'unmapped_pct',coalesce((SELECT round(sum(unmapped_lines)::numeric*100/nullif(sum(line_count),0),4) FROM line_sums),0))) INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.sumup_seller_report(text,date,date) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.sumup_seller_report(text,date,date) TO authenticated,service_role;
-- Referenced people cannot be removed while any conditional cashier reference remains.
CREATE FUNCTION public.sumup_staff_delete_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM pos_transactions WHERE source='sumup' AND cashier_id=OLD.id) THEN RAISE EXCEPTION 'Person har kassatransaktioner' USING ERRCODE='23503'; END IF; RETURN OLD;
END $$;
REVOKE ALL ON FUNCTION public.sumup_staff_delete_guard() FROM public,anon,authenticated;
CREATE TRIGGER sumup_staff_delete_guard BEFORE DELETE ON public.staff FOR EACH ROW EXECUTE FUNCTION public.sumup_staff_delete_guard();
CREATE FUNCTION public.pos_cashier_delete_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM pos_transactions WHERE source<>'sumup' AND cashier_id=OLD.id) THEN RAISE EXCEPTION 'Kassör har transaktioner' USING ERRCODE='23503'; END IF; RETURN OLD;
END $$;
REVOKE ALL ON FUNCTION public.pos_cashier_delete_guard() FROM public,anon,authenticated;
CREATE TRIGGER pos_cashier_delete_guard BEFORE DELETE ON public.pos_cashiers FOR EACH ROW EXECUTE FUNCTION public.pos_cashier_delete_guard();