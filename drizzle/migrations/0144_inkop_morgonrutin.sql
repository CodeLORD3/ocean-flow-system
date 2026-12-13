-- Morgonrutin för inköp: logg och publicering av Butikspris oberoende av inställningen Daglig körning.
CREATE TABLE public.inkop_morgonrutin_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  status text NOT NULL DEFAULT 'fel' CHECK (status IN ('ok','fel','delvis')),
  trigger text NOT NULL DEFAULT 'schema',
  attesterade integer NOT NULL DEFAULT 0,
  bokforda integer NOT NULL DEFAULT 0,
  partier integer NOT NULL DEFAULT 0,
  hoppade jsonb NOT NULL DEFAULT '[]'::jsonb,
  behover_atgard jsonb NOT NULL DEFAULT '[]'::jsonb,
  butikspris jsonb,
  message text,
  error text
);
CREATE INDEX inkop_morgonrutin_runs_started_idx ON public.inkop_morgonrutin_runs (started_at DESC);
ALTER TABLE public.inkop_morgonrutin_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin läser morgonrutin inköp" ON public.inkop_morgonrutin_runs FOR SELECT TO authenticated
  USING ((select public.is_platform_admin((select auth.uid()))) OR (select public.has_role((select auth.uid()), 'admin'::app_role)));
GRANT SELECT ON public.inkop_morgonrutin_runs TO authenticated;
GRANT ALL ON public.inkop_morgonrutin_runs TO service_role;

CREATE OR REPLACE FUNCTION public.butikspris_publish(p_price_list_id uuid, p_rows jsonb, p_actor uuid, p_daily boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r jsonb; p public.products; i public.pos_price_list_items; v_history uuid; v_log uuid; v_email text; v_items jsonb:='[]'::jsonb; v_old_claims text; v_result jsonb; v_count integer:=0; v_daily text;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Endast servern får publicera dessa förslag.'; END IF;
 IF p_daily THEN
 IF current_setting('app.inkop_morgonrutin',true)='on' THEN
 IF p_actor IS NOT NULL THEN RAISE EXCEPTION 'Morgonrutinen publicerar utan inloggad användare.'; END IF; v_email:='Morgonrutin inköp';
 ELSE
 IF p_actor IS NOT NULL OR NOT EXISTS(SELECT 1 FROM public.system_settings WHERE key='butikspris_dagspris_aktivt' AND value='true'::jsonb) THEN RAISE EXCEPTION 'Daglig publicering är avstängd.'; END IF;v_email:='Daglig körning';
 END IF;
 ELSE
 IF p_actor IS NULL OR NOT public.has_role(p_actor,'admin') THEN RAISE EXCEPTION 'Endast administratör kan publicera priser.'; END IF;
 SELECT email INTO v_email FROM public.staff WHERE user_id=p_actor LIMIT 1;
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
END $function$;

CREATE OR REPLACE FUNCTION public.pos_publish_prices(p_price_list_id uuid, p_items jsonb, p_staff uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_country char(2); v_now timestamptz := now(); v_count int := 0; v_regs int := 0; v_list_name text; r record;
BEGIN
 IF NOT public.has_role(auth.uid(), 'admin') AND NOT (auth.role()='service_role' AND current_setting('app.butikspris_daily',true)='on' AND (current_setting('app.inkop_morgonrutin',true)='on' OR EXISTS(SELECT 1 FROM public.system_settings WHERE key='butikspris_dagspris_aktivt' AND value='true'::jsonb)) AND EXISTS(SELECT 1 FROM public.pos_price_lists WHERE id=p_price_list_id AND country_code='SE' AND is_active)) THEN RAISE EXCEPTION 'Endast administratör kan publicera priser.'; END IF;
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
END $function$;


-- Morgonrutinens publicering: samma regler som daglig körning, men oberoende av inställningen.
CREATE OR REPLACE FUNCTION public.butikspris_publish_morgonrutin(p_price_list_id uuid, p_rows jsonb)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $fn$
DECLARE v_result jsonb;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Endast servern får köra morgonrutinen.'; END IF;
 PERFORM set_config('app.inkop_morgonrutin','on',true);
 v_result:=public.butikspris_publish(p_price_list_id,p_rows,NULL,true);
 PERFORM set_config('app.inkop_morgonrutin','',true);
 RETURN v_result;
END $fn$;
REVOKE EXECUTE ON FUNCTION public.butikspris_publish_morgonrutin(uuid,jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.butikspris_publish_morgonrutin(uuid,jsonb) TO service_role;
