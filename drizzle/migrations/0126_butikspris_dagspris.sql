ALTER TABLE public.pricing_rules DROP CONSTRAINT pricing_rules_stage_check;
ALTER TABLE public.pricing_rules ADD CONSTRAINT pricing_rules_stage_check CHECK (stage IN ('inkop_till_gross','gross_till_butik','butik_tg'));
ALTER TABLE public.pricing_rules DROP CONSTRAINT pricing_rules_rounding_check;
ALTER TABLE public.pricing_rules ADD CONSTRAINT pricing_rules_rounding_check CHECK (rounding IN ('ingen','krona','krona_5','nittio','slut49_79_98'));
ALTER TABLE public.pricing_rules ALTER COLUMN vat_rate DROP NOT NULL;
INSERT INTO public.system_settings (key,value) VALUES ('butikspris_dagspris_aktivt','false'::jsonb) ON CONFLICT (key) DO NOTHING;
CREATE OR REPLACE FUNCTION public.pos_publish_prices(p_price_list_id uuid, p_items jsonb, p_staff uuid DEFAULT NULL::uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public AS $$
DECLARE v_country char(2); v_now timestamptz := now(); v_count int := 0; v_regs int := 0; v_list_name text; r record;
BEGIN
 IF NOT public.has_role(auth.uid(), 'admin') AND NOT (auth.role()='service_role' AND current_setting('app.butikspris_daily',true)='on' AND EXISTS(SELECT 1 FROM public.system_settings WHERE key='butikspris_dagspris_aktivt' AND value='true'::jsonb) AND EXISTS(SELECT 1 FROM public.pos_price_lists WHERE id=p_price_list_id AND country_code='SE' AND is_active)) THEN RAISE EXCEPTION 'Endast administratör kan publicera priser.'; END IF;
 SELECT l.country_code,l.name INTO v_country,v_list_name FROM public.pos_price_lists l WHERE l.id=p_price_list_id;
 IF v_country IS NULL THEN RAISE EXCEPTION 'Prislistan finns inte.'; END IF;
 FOR r IN SELECT (e->>'product_id')::uuid AS product_id,round((e->>'price_inc_vat')::numeric,2) AS price,coalesce(e->>'vat_category','food') AS vat_category FROM jsonb_array_elements(coalesce(p_items,'[]'::jsonb)) e LOOP
 CONTINUE WHEN r.product_id IS NULL OR r.price IS NULL;
 INSERT INTO public.pos_price_list_items(price_list_id,product_id,price_inc_vat,vat_category,valid_from,published_by,published_at) VALUES(p_price_list_id,r.product_id,r.price,r.vat_category,v_now,p_staff,v_now) ON CONFLICT(price_list_id,product_id,valid_from) DO UPDATE SET price_inc_vat=excluded.price_inc_vat,vat_category=excluded.vat_category;
 v_count:=v_count+1;
 END LOOP;
 FOR r IN SELECT g.id FROM public.pos_registers g JOIN public.stores s ON s.id=g.store_id WHERE g.is_active AND s.region_country=v_country AND coalesce(s.pos_enabled,false) LOOP
 PERFORM public.pos_journal_append(r.id,'price_changed',jsonb_build_object('source','price_list','price_list',v_list_name,'price_list_id',p_price_list_id,'items',v_count),p_staff);v_regs:=v_regs+1;
 END LOOP;
 RETURN jsonb_build_object('items',v_count,'registers',v_regs,'valid_from',v_now);
END $$;
CREATE FUNCTION public.butikspris_publish(p_price_list_id uuid,p_rows jsonb,p_actor uuid,p_daily boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r jsonb; p public.products; i public.pos_price_list_items; v_history uuid; v_log uuid; v_email text; v_items jsonb:='[]'::jsonb; v_old_claims text; v_result jsonb; v_count integer:=0; v_daily text;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Endast servern får publicera dessa förslag.'; END IF;
 IF p_daily THEN
 IF p_actor IS NOT NULL OR NOT EXISTS(SELECT 1 FROM public.system_settings WHERE key='butikspris_dagspris_aktivt' AND value='true'::jsonb) THEN RAISE EXCEPTION 'Daglig publicering är avstängd.'; END IF;v_email:='Daglig körning';
 ELSE
 IF p_actor IS NULL OR NOT public.has_role(p_actor,'admin') THEN RAISE EXCEPTION 'Endast administratör kan publicera priser.'; END IF;
 SELECT email INTO v_email FROM public.profiles WHERE id=p_actor;
 IF v_email IS NULL THEN SELECT email INTO v_email FROM public.staff WHERE user_id=p_actor LIMIT 1; END IF;
 IF v_email IS NULL THEN RAISE EXCEPTION 'Inloggad e-post saknas.'; END IF;
 END IF;
 PERFORM 1 FROM public.pos_price_lists WHERE id=p_price_list_id AND country_code='SE' AND is_active FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Aktiv svensk prislista saknas.'; END IF;
 IF jsonb_typeof(p_rows) IS DISTINCT FROM 'array' OR jsonb_array_length(p_rows)=0 THEN RAISE EXCEPTION 'Inga rader valda.'; END IF;
 IF (SELECT count(*) FROM jsonb_array_elements(p_rows))<>(SELECT count(DISTINCT e->>'product_id') FROM jsonb_array_elements(p_rows) e) THEN RAISE EXCEPTION 'Dubblerad produkt.'; END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(p_rows) LOOP
 SELECT * INTO p FROM public.products WHERE id=(r->>'product_id')::uuid FOR UPDATE;
 IF NOT FOUND OR p.active IS DISTINCT FROM true THEN RAISE EXCEPTION 'Produkten är inte aktiv.'; END IF;
 SELECT * INTO i FROM public.pos_price_list_items WHERE price_list_id=p_price_list_id AND product_id=p.id AND valid_from<=now() ORDER BY valid_from DESC LIMIT 1 FOR UPDATE;
 IF NOT FOUND OR i.price_inc_vat IS DISTINCT FROM (r->>'gallande')::numeric OR i.vat_category IS DISTINCT FROM r->>'vat_category' THEN RAISE EXCEPTION 'Listpriset ändrades. Läs om förslagen.'; END IF;
 IF (r->>'forslag_inkl')::numeric IS NULL OR (r->>'forslag_inkl')::numeric<=1 OR r->>'status' IN ('oforandrat','saknar_kostnad') THEN RAISE EXCEPTION 'Raden kan inte publiceras.'; END IF;
 IF i.price_inc_vat>1 AND abs(((r->>'forslag_inkl')::numeric-i.price_inc_vat)/i.price_inc_vat*100)>30 AND NOT coalesce((r->>'confirmed')::boolean,false) THEN RAISE EXCEPTION 'Stopp måste bekräftas per rad.'; END IF;
 IF p_daily AND (r->>'kalla'<>'day_price' OR r->>'status' NOT IN ('nytt','andring') OR p.day_price_lots<=0 OR p.day_price<=0) THEN RAISE EXCEPTION 'Daglig körning får bara publicera dagspris utan stopp.'; END IF;
 IF r->>'kalla'='day_price' AND (p.day_price IS DISTINCT FROM (r->>'kostnadsbas')::numeric OR p.day_price_lots IS DISTINCT FROM (r->>'antal_partier')::integer) THEN RAISE EXCEPTION 'Dagspriset ändrades. Läs om förslagen.'; END IF;
 IF r->>'kalla'='cost_price' AND (p.cost_price IS DISTINCT FROM (r->>'kostnadsbas')::numeric OR (p.day_price>0 AND p.day_price_lots>0)) THEN RAISE EXCEPTION 'Reservpriset ändrades. Läs om förslagen.'; END IF;
 IF r->>'kalla'='rek_butik' AND (p.unit<>'st' OR p.retail_suggested IS DISTINCT FROM (r->>'forslag_inkl')::numeric OR i.price_inc_vat>1) THEN RAISE EXCEPTION 'Butiksförslaget ändrades.'; END IF;
 INSERT INTO public.price_history(product_id,sku,old_price,new_price,valid_from,reason,changed_by,publish_status,published_at) VALUES(p.id,p.sku,i.price_inc_vat,(r->>'forslag_inkl')::numeric,(now() AT TIME ZONE 'Europe/Stockholm')::date,CASE WHEN r->>'status'='stopp' THEN 'dagspris, bekräftat stopp' ELSE 'dagspris' END,v_email,'publicerad',now()) RETURNING id INTO v_history;
 INSERT INTO public.price_publish_log(price_history_id,sku,target,status,request,response) VALUES(v_history,p.sku,'kassa','ok',jsonb_build_object('kind','butikspris_product','daily',p_daily,'actor',p_actor,'proposal',r),jsonb_build_object('price_inc_vat',(r->>'forslag_inkl')::numeric)) RETURNING id INTO v_log;
 v_items:=v_items||jsonb_build_array(jsonb_build_object('product_id',p.id,'price_inc_vat',(r->>'forslag_inkl')::numeric,'vat_category',i.vat_category));v_count:=v_count+1;
 END LOOP;
 v_old_claims:=current_setting('request.jwt.claims',true);v_daily:=current_setting('app.butikspris_daily',true);
 IF p_daily THEN PERFORM set_config('app.butikspris_daily','on',true); ELSE PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',p_actor,'role','authenticated')::text,true); END IF;
 v_result:=public.pos_publish_prices(p_price_list_id,v_items,p_actor);
 PERFORM set_config('request.jwt.claims',coalesce(v_old_claims,''),true);PERFORM set_config('app.butikspris_daily',coalesce(v_daily,''),true);
 RETURN jsonb_build_object('published',v_count,'result',v_result);
END $$;
REVOKE ALL ON FUNCTION public.butikspris_publish(uuid,jsonb,uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.butikspris_publish(uuid,jsonb,uuid,boolean) TO service_role;
CREATE FUNCTION public.butikspris_set_tg(p_category text,p_value numeric)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_id uuid;
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Endast administratör får ändra TG.'; END IF;
 IF nullif(trim(p_category),'') IS NULL OR p_value IS NULL OR p_value<0 OR p_value>=100 THEN RAISE EXCEPTION 'TG måste vara minst 0 och under 100.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('butikspris_tg:'||p_category));
 SELECT id INTO v_id FROM public.pricing_rules WHERE stage='butik_tg' AND scope_type='category' AND category=p_category AND store_id IS NULL ORDER BY valid_from DESC,updated_at DESC,id LIMIT 1 FOR UPDATE;
 IF v_id IS NULL THEN INSERT INTO public.pricing_rules(stage,scope_type,category,method,value,vat_rate,rounding,active,note,created_by) VALUES('butik_tg','category',p_category,'margin_pct',p_value,NULL,'slut49_79_98',true,'Butikspris ur dagspris',auth.uid()) RETURNING id INTO v_id;
 ELSE UPDATE public.pricing_rules SET method='margin_pct',value=p_value,vat_rate=NULL,rounding='slut49_79_98',active=true,note='Butikspris ur dagspris',valid_from=(now() AT TIME ZONE 'Europe/Stockholm')::date WHERE id=v_id; END IF;
 RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.butikspris_set_tg(text,numeric) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.butikspris_set_tg(text,numeric) TO authenticated,service_role;
CREATE FUNCTION public.butikspris_set_active(p_active boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Endast administratör får ändra daglig publicering.'; END IF;
 IF p_active IS NULL THEN RAISE EXCEPTION 'Välj på eller av.'; END IF;
 INSERT INTO public.system_settings(key,value) VALUES('butikspris_dagspris_aktivt',to_jsonb(p_active)) ON CONFLICT(key) DO UPDATE SET value=excluded.value;
 RETURN p_active;
END $$;
REVOKE ALL ON FUNCTION public.butikspris_set_active(boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.butikspris_set_active(boolean) TO authenticated,service_role;