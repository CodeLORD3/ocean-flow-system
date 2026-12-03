ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS haccp_responsible_staff_id uuid, ADD COLUMN IF NOT EXISTS haccp_deputy_staff_id uuid, ADD COLUMN IF NOT EXISTS haccp_brine_ph_min numeric, ADD COLUMN IF NOT EXISTS haccp_brine_ph_max numeric;
ALTER TABLE public.cooking_records ADD COLUMN IF NOT EXISTS brine_temp_c numeric, ADD COLUMN IF NOT EXISTS brine_ph numeric, ADD COLUMN IF NOT EXISTS brine_status text, ADD COLUMN IF NOT EXISTS brine_deviation_id uuid;
ALTER TABLE public.shop_orders ADD COLUMN IF NOT EXISTS dispatched_at timestamptz;
ALTER TABLE public.customer_orders ADD COLUMN IF NOT EXISTS dispatched_at timestamptz;

CREATE TABLE public.order_dispatch_temps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_kind text NOT NULL CHECK (order_kind IN ('butiksorder','kundorder')),
  shop_order_id uuid REFERENCES public.shop_orders(id) ON DELETE CASCADE,
  customer_order_id uuid REFERENCES public.customer_orders(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  chill_temp_c numeric NOT NULL,
  frozen_temp_c numeric,
  status text NOT NULL,
  deviation_id uuid,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  recorded_by_user uuid,
  recorded_by_staff_id uuid,
  recorded_by_name text NOT NULL,
  CHECK ((order_kind='butiksorder' AND shop_order_id IS NOT NULL AND customer_order_id IS NULL) OR (order_kind='kundorder' AND customer_order_id IS NOT NULL AND shop_order_id IS NULL))
);
GRANT SELECT ON public.order_dispatch_temps TO authenticated;
GRANT ALL ON public.order_dispatch_temps TO service_role;
ALTER TABLE public.order_dispatch_temps ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Personal laser utlastningstemperaturer" ON public.order_dispatch_temps FOR SELECT TO authenticated USING (public.is_staff() AND public.can_see_store(store_id));
CREATE UNIQUE INDEX order_dispatch_temps_shop_uq ON public.order_dispatch_temps(shop_order_id) WHERE shop_order_id IS NOT NULL;
CREATE UNIQUE INDEX order_dispatch_temps_customer_uq ON public.order_dispatch_temps(customer_order_id) WHERE customer_order_id IS NOT NULL;
CREATE INDEX order_dispatch_temps_store_idx ON public.order_dispatch_temps(store_id, recorded_at DESC);
CREATE INDEX shop_orders_dispatched_idx ON public.shop_orders(dispatched_at) WHERE dispatched_at IS NOT NULL;
CREATE INDEX customer_orders_dispatched_idx ON public.customer_orders(dispatched_at) WHERE dispatched_at IS NOT NULL;

CREATE OR REPLACE FUNCTION public.stamp_shop_order_dispatched() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
IF NEW.status IN ('Skickad','Levererad') AND coalesce(OLD.status,'') NOT IN ('Skickad','Levererad') AND NEW.dispatched_at IS NULL THEN NEW.dispatched_at:=now(); END IF;
RETURN NEW; END $$;
CREATE TRIGGER trg_stamp_shop_order_dispatched BEFORE UPDATE ON public.shop_orders FOR EACH ROW EXECUTE FUNCTION public.stamp_shop_order_dispatched();
CREATE OR REPLACE FUNCTION public.stamp_customer_order_dispatched() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
IF NEW.order_type='leverans' AND NEW.handed_over_at IS NOT NULL AND OLD.handed_over_at IS NULL AND NEW.dispatched_at IS NULL THEN NEW.dispatched_at:=now(); END IF;
RETURN NEW; END $$;
CREATE TRIGGER trg_stamp_customer_order_dispatched BEFORE UPDATE ON public.customer_orders FOR EACH ROW EXECUTE FUNCTION public.stamp_customer_order_dispatched();

CREATE OR REPLACE FUNCTION public.order_dispatch_temp_register(_kind text, _order_id uuid, _chill numeric, _frozen numeric DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE so record; co record; target uuid; person record; nm text; bad boolean; reason text; rid uuid:=gen_random_uuid(); dev uuid;
BEGIN
IF auth.uid() IS NULL OR NOT public.is_staff() THEN RAISE EXCEPTION 'Ingen behörighet'; END IF;
IF _chill IS NULL THEN RAISE EXCEPTION 'Ange temperaturen för kylvaror'; END IF;
IF _kind='butiksorder' THEN
  SELECT * INTO so FROM public.shop_orders WHERE id=_order_id;
  IF so.id IS NULL OR NOT public.can_see_store(so.store_id) THEN RAISE EXCEPTION 'Ordern hittades inte'; END IF;
  SELECT id INTO target FROM public.stores WHERE legal_entity_id=so.legal_entity_id AND cardinality(coalesce(haccp_covers_store_ids,'{}'::uuid[]))>0 ORDER BY name LIMIT 1;
  target:=coalesce(target,so.store_id);
ELSIF _kind='kundorder' THEN
  SELECT * INTO co FROM public.customer_orders WHERE id=_order_id;
  IF co.id IS NULL OR NOT public.can_see_store(co.store_id) THEN RAISE EXCEPTION 'Ordern hittades inte'; END IF;
  SELECT id INTO target FROM public.stores WHERE id=co.store_id OR co.store_id=ANY(coalesce(haccp_covers_store_ids,'{}'::uuid[])) ORDER BY (cardinality(coalesce(haccp_covers_store_ids,'{}'::uuid[]))>0) DESC, name LIMIT 1;
  target:=coalesce(target,co.store_id);
ELSE RAISE EXCEPTION 'Okänd ordertyp'; END IF;
IF EXISTS(SELECT 1 FROM public.order_dispatch_temps WHERE shop_order_id=_order_id OR customer_order_id=_order_id) THEN RAISE EXCEPTION 'Temperaturen vid utlastning är redan registrerad för ordern'; END IF;
SELECT * INTO person FROM public.staff WHERE user_id=auth.uid() LIMIT 1;
nm:=nullif(trim(concat_ws(' ',person.first_name,person.last_name)),'');
IF nm IS NULL THEN RAISE EXCEPTION 'Kontot måste vara kopplat till personal med fullständigt namn'; END IF;
bad:=_chill>4 OR (_frozen IS NOT NULL AND _frozen>-18);
IF bad THEN
  reason:=concat_ws(' ',CASE WHEN _chill>4 THEN format('Kylvaror %s grader, högst 4 grader.',_chill) END,CASE WHEN _frozen IS NOT NULL AND _frozen>-18 THEN format('Frysvaror %s grader, högst minus 18 grader.',_frozen) END);
  INSERT INTO public.deviations(source,source_id,title,description,created_by,store_id) VALUES('order_dispatch_temp',rid::text,'För hög temperatur vid utlastning',reason,person.id,target) RETURNING id INTO dev;
END IF;
INSERT INTO public.order_dispatch_temps(id,order_kind,shop_order_id,customer_order_id,store_id,chill_temp_c,frozen_temp_c,status,deviation_id,recorded_by_user,recorded_by_staff_id,recorded_by_name)
VALUES(rid,_kind,CASE WHEN _kind='butiksorder' THEN _order_id END,CASE WHEN _kind='kundorder' THEN _order_id END,target,_chill,_frozen,CASE WHEN bad THEN 'avvikelse' ELSE 'godkand' END,dev,auth.uid(),person.id,nm);
RETURN rid; END $$;
REVOKE EXECUTE ON FUNCTION public.order_dispatch_temp_register(text,uuid,numeric,numeric) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.order_dispatch_temp_register(text,uuid,numeric,numeric) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.evaluate_cooking_record()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$ DECLARE dev uuid; st_id uuid; pmin numeric; pmax numeric; brine_bad boolean; BEGIN
IF NEW.cook_end < NEW.cook_start THEN RAISE EXCEPTION 'Kokningens sluttid måste vara efter starttiden'; END IF;
NEW.status:=CASE WHEN NEW.core_temp_c>=75 THEN 'godkand' ELSE 'avvikelse' END;
st_id:=(SELECT sl.store_id FROM public.stock_movements sm JOIN public.storage_locations sl ON sl.id=sm.location_id WHERE sm.lot_id=NEW.lot_id ORDER BY sm.created_at LIMIT 1);
IF NEW.status='avvikelse' AND NEW.deviation_id IS NULL THEN
INSERT INTO public.deviations(source,source_id,title,description,created_by,store_id) VALUES('cooking_record',NEW.id::text,'Kokning under 75 grader',format('Kärntemperatur %s grader. Minst 75 grader krävs.',NEW.core_temp_c),NEW.recorded_by,st_id) RETURNING id INTO dev;
NEW.deviation_id:=dev; END IF;
IF NEW.brine_temp_c IS NULL AND NEW.brine_ph IS NULL THEN NEW.brine_status:=NULL;
ELSE
SELECT haccp_brine_ph_min,haccp_brine_ph_max INTO pmin,pmax FROM public.stores WHERE id=st_id;
brine_bad:=coalesce(NEW.brine_temp_c>4,false) OR (NEW.brine_ph IS NOT NULL AND ((pmin IS NOT NULL AND NEW.brine_ph<pmin) OR (pmax IS NOT NULL AND NEW.brine_ph>pmax)));
NEW.brine_status:=CASE WHEN brine_bad THEN 'avvikelse' ELSE 'godkand' END;
IF brine_bad AND NEW.brine_deviation_id IS NULL THEN
INSERT INTO public.deviations(source,source_id,title,description,created_by,store_id) VALUES('cooking_brine',NEW.id::text,'Lagen utanför gränsen',concat_ws(' ',CASE WHEN NEW.brine_temp_c>4 THEN format('Lagens temperatur %s grader, högst 4 grader.',NEW.brine_temp_c) END,CASE WHEN NEW.brine_ph IS NOT NULL AND ((pmin IS NOT NULL AND NEW.brine_ph<pmin) OR (pmax IS NOT NULL AND NEW.brine_ph>pmax)) THEN format('Lagens pH %s utanför gränsen.',NEW.brine_ph) END),NEW.recorded_by,st_id) RETURNING id INTO dev;
NEW.brine_deviation_id:=dev; END IF;
END IF;
NEW.updated_at:=now(); RETURN NEW; END $function$;

CREATE TABLE public.instrument_ice_tests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  instrument_id uuid NOT NULL REFERENCES public.instruments(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  tested_on date NOT NULL,
  reading_c numeric NOT NULL,
  approved boolean NOT NULL,
  action text,
  measured_by_name text NOT NULL,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.instrument_ice_tests TO authenticated;
GRANT ALL ON public.instrument_ice_tests TO service_role;
ALTER TABLE public.instrument_ice_tests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Personal laser isvattentest" ON public.instrument_ice_tests FOR SELECT TO authenticated USING (public.is_staff() AND public.can_see_store(store_id));
CREATE POLICY "Personal registrerar isvattentest" ON public.instrument_ice_tests FOR INSERT TO authenticated WITH CHECK (public.is_staff() AND public.can_see_store(store_id));
CREATE INDEX instrument_ice_tests_instrument_idx ON public.instrument_ice_tests(instrument_id, tested_on DESC);
CREATE INDEX instrument_ice_tests_store_idx ON public.instrument_ice_tests(store_id);
CREATE OR REPLACE FUNCTION public.instrument_ice_tests_fill() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
NEW.store_id:=(SELECT store_id FROM public.instruments WHERE id=NEW.instrument_id);
IF NEW.store_id IS NULL THEN RAISE EXCEPTION 'Termometern saknar butik'; END IF;
IF nullif(trim(NEW.measured_by_name),'') IS NULL THEN RAISE EXCEPTION 'Ange vem som mätte'; END IF;
NEW.created_by:=auth.uid(); RETURN NEW; END $$;
CREATE TRIGGER trg_instrument_ice_tests_fill BEFORE INSERT ON public.instrument_ice_tests FOR EACH ROW EXECUTE FUNCTION public.instrument_ice_tests_fill();

CREATE TABLE public.haccp_week_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  week_start date NOT NULL,
  comment text NOT NULL,
  snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  signed_by_staff_id uuid,
  signed_by_name text NOT NULL,
  signed_by_user uuid NOT NULL,
  signed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (store_id, week_start)
);
GRANT SELECT ON public.haccp_week_reviews TO authenticated;
GRANT ALL ON public.haccp_week_reviews TO service_role;
ALTER TABLE public.haccp_week_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Personal laser veckogenomgangar" ON public.haccp_week_reviews FOR SELECT TO authenticated USING (public.is_staff() AND public.can_see_store(store_id));

CREATE OR REPLACE FUNCTION public.haccp_week_can_sign(_store_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
SELECT auth.uid() IS NOT NULL AND (public.is_platform_admin(auth.uid()) OR public.has_role(auth.uid(),'owner') OR EXISTS(SELECT 1 FROM public.staff st JOIN public.stores s ON s.id=_store_id WHERE st.user_id=auth.uid() AND st.id IN (s.haccp_responsible_staff_id,s.haccp_deputy_staff_id))) $$;
REVOKE EXECUTE ON FUNCTION public.haccp_week_can_sign(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.haccp_week_can_sign(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.haccp_day_build(_store_id uuid, _day date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE d date:=coalesce(_day,(now() AT TIME ZONE 'Europe/Stockholm')::date); r record; ids uuid[]; sec jsonb:='[]'; rows jsonb; st text; k text; title text; cp record; cr jsonb; n int; bad boolean; missing boolean; cooked uuid[]; produced uuid[]; signedclean boolean; settings record; wk date;
BEGIN
wk:=d-(extract(isodow from d)::int-1);
SELECT * INTO settings FROM public.stores WHERE id=_store_id;
ids:=array_append(settings.haccp_covers_store_ids,_store_id);
SELECT * INTO r FROM public.haccp_day_reviews WHERE store_id=_store_id AND day=d;
IF r.status='signerad' THEN RETURN r.snapshot||jsonb_build_object('status','signerad','signed_by_name',r.signed_by_name,'signed_at',r.signed_at,'can_see_history',public.haccp_can_see_history(),'required',(public.haccp_day_status(_store_id,d)->'required'),'settings',jsonb_build_object('required',settings.haccp_signoff_required,'from',settings.haccp_signoff_from,'covers',settings.haccp_covers_store_ids),'can_manage_settings',public.is_platform_admin(auth.uid()) OR public.is_staff_manager()); END IF;
SELECT coalesce(array_agg(DISTINCT lt.to_lot_id),'{}'::uuid[]) INTO cooked FROM public.lot_transformations lt JOIN public.stock_transformations t ON t.target_lot_id=lt.to_lot_id AND t.source_lot_id=lt.from_lot_id WHERE t.store_id=ANY(ids) AND t.transform_kind='bearbeta' AND (t.performed_at AT TIME ZONE 'Europe/Stockholm')::date=d;
SELECT coalesce(array_agg(DISTINCT t.target_lot_id),'{}'::uuid[]) INTO produced FROM public.stock_transformations t WHERE t.store_id=ANY(ids) AND (t.performed_at AT TIME ZONE 'Europe/Stockholm')::date=d AND t.target_lot_id IS NOT NULL;
FOREACH k IN ARRAY ARRAY['mottagning','temperatur','kokning','nedkylning','rengoring','markning','utlastning','hallbarhet','ovriga_kontroller','avvikelser'] LOOP
CONTINUE WHEN k='utlastning' AND cardinality(coalesce(settings.haccp_covers_store_ids,'{}'::uuid[]))=0;
rows:='[]'; st:='ok'; missing:=false; bad:=false;
IF k='mottagning' THEN
title:='Mottagning (OPRP 1)';
SELECT coalesce(jsonb_agg(jsonb_build_object('lot_id',l.id,'parti',l.lot_number,'vara',p.name,'leverantor',s.name,'temperatur',l.receiving_temp_c) ORDER BY l.lot_number),'[]'),coalesce(bool_or(l.receiving_temp_c > CASE WHEN p.category='Färsk Fisk' THEN 2 ELSE 4 END),false),coalesce(bool_or(l.receiving_temp_c IS NULL OR s.name IS NULL OR trim(s.name)=''),false) INTO rows,bad,missing
FROM public.lots l JOIN public.products p ON p.id=l.product_id LEFT JOIN public.suppliers s ON s.id=l.supplier_id
WHERE EXISTS(SELECT 1 FROM public.stock_movements sm JOIN public.storage_locations sl ON sl.id=sm.location_id WHERE sm.lot_id=l.id AND sl.store_id=ANY(ids) AND (sm.quantity_kg>0 OR sm.quantity_pieces>0) AND sm.movement_type<>'tillverkning_in' AND (sm.created_at AT TIME ZONE 'Europe/Stockholm')::date=d);
st:=CASE WHEN bad THEN 'avvikelse' WHEN missing THEN 'saknas' WHEN rows='[]' THEN 'inget_idag' ELSE 'ok' END;
ELSIF k IN ('temperatur','rengoring','ovriga_kontroller') THEN
title:=CASE k WHEN 'temperatur' THEN 'Temperatur (OPRP 2)' WHEN 'rengoring' THEN 'Rengöring (OPRP 3)' ELSE 'Övriga kontroller' END;
FOR cp IN SELECT * FROM public.control_points WHERE active AND store_id=_store_id AND frequency='dagligen' AND CASE k WHEN 'temperatur' THEN category='temperatur' WHEN 'rengoring' THEN category='rengöring' ELSE category NOT IN ('temperatur','rengöring') END ORDER BY name LOOP
SELECT count(*),coalesce(bool_or(status='avvikelse'),false),coalesce(jsonb_agg(jsonb_build_object('tid',measured_at,'varde',coalesce(value_numeric::text,value_bool::text,value_text),'status',status) ORDER BY measured_at),'[]') INTO n,bad,cr FROM public.control_records WHERE control_point_id=cp.id AND (measured_at AT TIME ZONE 'Europe/Stockholm')::date=d;
IF bad THEN st:='avvikelse'; END IF;
IF (k='temperatur' AND n<3) OR (k='ovriga_kontroller' AND n=0) OR (k='rengoring' AND NOT EXISTS(SELECT 1 FROM public.control_records WHERE control_point_id=cp.id AND (measured_at AT TIME ZONE 'Europe/Stockholm')::date=d AND status='godkand')) THEN missing:=true; END IF;
rows:=rows||jsonb_build_array(jsonb_build_object('control_point_id',cp.id,'namn',cp.name,'unit',cp.unit,'antal',n,'krav',CASE WHEN k='temperatur' THEN 3 ELSE 1 END,'matningar',cr));
END LOOP;
IF k='rengoring' THEN
FOR cp IN SELECT * FROM public.control_points WHERE active AND store_id=_store_id AND frequency='veckovis' AND category='rengöring' ORDER BY name LOOP
SELECT count(*) FILTER (WHERE status='godkand'),coalesce(bool_or(status='avvikelse'),false),coalesce(jsonb_agg(jsonb_build_object('tid',measured_at,'varde',coalesce(value_numeric::text,value_bool::text,value_text),'status',status) ORDER BY measured_at),'[]') INTO n,bad,cr FROM public.control_records WHERE control_point_id=cp.id AND (measured_at AT TIME ZONE 'Europe/Stockholm')::date BETWEEN wk AND d;
IF bad THEN st:='avvikelse'; END IF;
IF n=0 AND extract(isodow from d)>=6 THEN missing:=true; END IF;
rows:=rows||jsonb_build_array(jsonb_build_object('control_point_id',cp.id,'namn',cp.name,'unit',cp.unit,'period','vecka','vecka_fran',wk,'antal',n,'krav',1,'matningar',cr));
END LOOP;
END IF;
IF k='temperatur' AND rows='[]' THEN missing:=true; END IF;
IF k='rengoring' THEN
SELECT EXISTS(SELECT 1 FROM public.store_cleaning_signatures WHERE store_id=_store_id AND dag=d AND undone_at IS NULL) INTO signedclean;
IF NOT signedclean THEN missing:=true; END IF;
SELECT rows||coalesce(jsonb_agg(jsonb_build_object('stadning',staff_name,'signerad',signed_at)),'[]') INTO rows FROM public.store_cleaning_signatures WHERE store_id=_store_id AND dag=d AND undone_at IS NULL;
END IF;
IF missing AND st<>'avvikelse' THEN st:='saknas'; END IF;
ELSIF k IN ('kokning','nedkylning') THEN
title:=CASE k WHEN 'kokning' THEN 'Kokning (CCP 1) och lag (OPRP 7)' ELSE 'Nedkylning (CCP 2)' END;
IF k='kokning' THEN
SELECT coalesce(jsonb_agg(jsonb_build_object('lot_id',l.id,'parti',l.lot_number,'vara',p.name,'journaler',coalesce((SELECT jsonb_agg(jsonb_build_object('start',c.cook_start,'slut',c.cook_end,'temperatur',c.core_temp_c,'status',c.status,'lag_temperatur',c.brine_temp_c,'lag_ph',c.brine_ph,'lag_status',c.brine_status)) FROM public.cooking_records c WHERE c.lot_id=l.id),'[]'))),'[]') INTO rows FROM public.lots l JOIN public.products p ON p.id=l.product_id WHERE l.id=ANY(cooked);
SELECT EXISTS(SELECT 1 FROM unnest(cooked) a WHERE NOT EXISTS(SELECT 1 FROM public.cooking_records c WHERE c.lot_id=a)),EXISTS(SELECT 1 FROM public.cooking_records WHERE lot_id=ANY(cooked) AND (status='avvikelse' OR brine_status='avvikelse')) INTO missing,bad;
ELSE
SELECT coalesce(jsonb_agg(jsonb_build_object('lot_id',l.id,'parti',l.lot_number,'vara',p.name,'journaler',coalesce((SELECT jsonb_agg(jsonb_build_object('start',c.start_at,'slut',c.end_at,'temperatur',c.end_temp_c,'minuter',c.duration_minutes,'status',c.status)) FROM public.chilling_records c WHERE c.lot_id=l.id),'[]'))),'[]') INTO rows FROM public.lots l JOIN public.products p ON p.id=l.product_id WHERE l.id=ANY(cooked);
SELECT EXISTS(SELECT 1 FROM unnest(cooked) a WHERE NOT EXISTS(SELECT 1 FROM public.chilling_records c WHERE c.lot_id=a)),EXISTS(SELECT 1 FROM public.chilling_records WHERE lot_id=ANY(cooked) AND status='avvikelse') INTO missing,bad;
END IF;
st:=CASE WHEN bad THEN 'avvikelse' WHEN missing THEN 'saknas' WHEN cardinality(cooked)=0 THEN 'inget_idag' ELSE 'ok' END;
ELSIF k='utlastning' THEN
title:='Utlastning';
WITH o AS (
SELECT 'butiksorder'::text typ,so.id,so.dispatched_at,coalesce(s2.name,'butik') namn FROM public.shop_orders so LEFT JOIN public.stores s2 ON s2.id=so.store_id WHERE so.legal_entity_id=settings.legal_entity_id AND so.dispatched_at IS NOT NULL AND (so.dispatched_at AT TIME ZONE 'Europe/Stockholm')::date=d
UNION ALL
SELECT 'kundorder',co.id,co.dispatched_at,concat_ws(' ',co.order_number::text,co.customer_name_snapshot) FROM public.customer_orders co WHERE co.store_id=ANY(ids) AND co.dispatched_at IS NOT NULL AND (co.dispatched_at AT TIME ZONE 'Europe/Stockholm')::date=d)
SELECT coalesce(jsonb_agg(jsonb_build_object('order_typ',o.typ,'order_id',o.id,'namn',CASE o.typ WHEN 'butiksorder' THEN 'Butiksorder till '||o.namn ELSE 'Kundorder '||o.namn END,'skickad',o.dispatched_at,'kyl',t.chill_temp_c,'frys',t.frozen_temp_c,'utlastning_status',t.status,'registrerad_av',t.recorded_by_name,'registrerad',t.recorded_at) ORDER BY o.dispatched_at),'[]'),coalesce(bool_or(t.status='avvikelse'),false),coalesce(bool_or(t.id IS NULL),false) INTO rows,bad,missing FROM o LEFT JOIN public.order_dispatch_temps t ON (o.typ='butiksorder' AND t.shop_order_id=o.id) OR (o.typ='kundorder' AND t.customer_order_id=o.id);
st:=CASE WHEN bad THEN 'avvikelse' WHEN missing THEN 'saknas' WHEN rows='[]' THEN 'inget_idag' ELSE 'ok' END;
ELSIF k='markning' THEN
title:='Märkning (OPRP 4)';
SELECT coalesce(jsonb_agg(jsonb_build_object('lot_id',l.id,'parti',l.lot_number,'vara',p.name,'bast_fore',l.best_before)),'[]') INTO rows FROM public.lots l JOIN public.products p ON p.id=l.product_id WHERE l.id=ANY(produced);
ELSIF k='hallbarhet' THEN
title:='Hållbarhet (OPRP 5)';
SELECT coalesce(jsonb_agg(jsonb_build_object('lot_id',l.id,'parti',l.lot_number,'vara',p.name,'bast_fore',l.best_before)),'[]') INTO rows FROM public.lots l JOIN public.products p ON p.id=l.product_id WHERE l.status='aktiv' AND l.best_before<d AND EXISTS(SELECT 1 FROM public.stock_movements sm JOIN public.storage_locations sl ON sl.id=sm.location_id WHERE sm.lot_id=l.id AND sl.store_id=ANY(ids) GROUP BY sm.location_id HAVING sum(sm.quantity_kg)>0 OR sum(sm.quantity_pieces)>0);
IF rows<>'[]' THEN st:='avvikelse'; END IF;
ELSE
title:='Avvikelser';
SELECT coalesce(jsonb_agg(jsonb_build_object('id',dv.id,'rubrik',dv.title,'beskrivning',dv.description,'atgard',dv.immediate_action,'skapad',dv.created_at)),'[]'),coalesce(bool_or((dv.created_at AT TIME ZONE 'Europe/Stockholm')::date=d AND nullif(trim(dv.immediate_action),'') IS NULL),false) INTO rows,bad FROM public.deviations dv WHERE dv.store_id=_store_id AND dv.closed_at IS NULL AND dv.source<>'time_clock_rest';
IF bad THEN st:='avvikelse'; END IF;
END IF;
sec:=sec||jsonb_build_array(jsonb_build_object('nyckel',k,'rubrik',title,'auto_status',st,'auto_rader',rows,'reviewed',coalesce((r.sections->k->>'reviewed')::boolean,false),'reviewed_by_name',r.sections->k->'reviewed_by_name','reviewed_at',r.sections->k->'reviewed_at','comment',r.sections->k->'comment'));
END LOOP;
RETURN jsonb_build_object('store_id',_store_id,'day',d,'status',coalesce(r.status,'oppen'),'sections',sec,'signed_by_name',r.signed_by_name,'signed_at',r.signed_at,'can_see_history',public.haccp_can_see_history(),'required',public.haccp_day_status(_store_id,d)->'required','settings',jsonb_build_object('required',settings.haccp_signoff_required,'from',settings.haccp_signoff_from,'covers',settings.haccp_covers_store_ids),'can_manage_settings',public.is_platform_admin(auth.uid()) OR public.is_staff_manager());
END $function$;
REVOKE EXECUTE ON FUNCTION public.haccp_day_build(uuid,date) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.haccp_day_build(uuid,date) TO service_role;
CREATE OR REPLACE FUNCTION public.haccp_day_get(_store_id uuid, _day date DEFAULT NULL::date)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE d date:=coalesce(_day,(now() AT TIME ZONE 'Europe/Stockholm')::date);
BEGIN
PERFORM public.haccp_assert_access(_store_id,d);
RETURN public.haccp_day_build(_store_id,d); END $$;

CREATE OR REPLACE FUNCTION public.haccp_week_get(_store_id uuid, _week_start date)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE today date:=(now() AT TIME ZONE 'Europe/Stockholm')::date; ws date; dd date; days jsonb:='[]'; j jsonb; r record; wr record; devs jsonb; s record;
BEGIN
PERFORM public.haccp_assert_access(_store_id,today,false);
IF NOT (public.haccp_week_can_sign(_store_id) OR public.haccp_can_see_history()) THEN RAISE EXCEPTION 'Veckogenomgången kan bara öppnas av HACCP-ansvarig, ersättare eller behörig person'; END IF;
ws:=coalesce(_week_start,today); ws:=ws-(extract(isodow from ws)::int-1);
IF ws>today THEN RAISE EXCEPTION 'Veckan har inte börjat'; END IF;
FOR dd IN SELECT g::date FROM generate_series(ws::timestamp,least(ws+6,today)::timestamp,interval '1 day') g LOOP
SELECT * INTO r FROM public.haccp_day_reviews WHERE store_id=_store_id AND day=dd;
j:=CASE WHEN r.status='signerad' THEN r.snapshot ELSE public.haccp_day_build(_store_id,dd) END;
days:=days||jsonb_build_array(jsonb_build_object('day',dd,'status',coalesce(r.status,'ej_paborjad'),'signed_by_name',r.signed_by_name,'signed_at',r.signed_at,'sections',(SELECT coalesce(jsonb_agg(jsonb_build_object('nyckel',x->>'nyckel','rubrik',x->>'rubrik','auto_status',x->>'auto_status','reviewed',x->'reviewed')),'[]') FROM jsonb_array_elements(j->'sections') x)));
END LOOP;
SELECT coalesce(jsonb_agg(jsonb_build_object('id',dv.id,'rubrik',dv.title,'beskrivning',dv.description,'atgard',dv.immediate_action,'skapad',dv.created_at,'stangd',dv.closed_at) ORDER BY dv.created_at),'[]') INTO devs FROM public.deviations dv WHERE dv.store_id=_store_id AND dv.source<>'time_clock_rest' AND (dv.created_at AT TIME ZONE 'Europe/Stockholm')::date BETWEEN ws AND ws+6;
SELECT * INTO wr FROM public.haccp_week_reviews WHERE store_id=_store_id AND week_start=ws;
SELECT (SELECT trim(concat_ws(' ',first_name,last_name)) FROM public.staff WHERE id=st.haccp_responsible_staff_id) ansvarig,(SELECT trim(concat_ws(' ',first_name,last_name)) FROM public.staff WHERE id=st.haccp_deputy_staff_id) ersattare INTO s FROM public.stores st WHERE st.id=_store_id;
RETURN jsonb_build_object('week_start',ws,'week_end',ws+6,'days',days,'deviations',devs,'can_sign',public.haccp_week_can_sign(_store_id),'ansvarig',s.ansvarig,'ersattare',s.ersattare,
 'review',CASE WHEN wr.id IS NULL THEN NULL ELSE jsonb_build_object('signed_by_name',wr.signed_by_name,'signed_at',wr.signed_at,'comment',wr.comment) END);
END $$;
REVOKE EXECUTE ON FUNCTION public.haccp_week_get(uuid,date) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.haccp_week_get(uuid,date) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.haccp_week_sign(_store_id uuid, _week_start date, _comment text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE today date:=(now() AT TIME ZONE 'Europe/Stockholm')::date; ws date; person record; nm text; j jsonb;
BEGIN
PERFORM public.haccp_assert_access(_store_id,today,false);
IF NOT public.haccp_week_can_sign(_store_id) THEN RAISE EXCEPTION 'Bara HACCP-ansvarig, ersättare, ägare eller plattformsadministratör får signera veckan'; END IF;
IF length(trim(coalesce(_comment,'')))<10 THEN RAISE EXCEPTION 'Skriv en kommentar på minst 10 tecken'; END IF;
ws:=_week_start-(extract(isodow from _week_start)::int-1);
IF ws>today THEN RAISE EXCEPTION 'Veckan har inte börjat'; END IF;
PERFORM pg_advisory_xact_lock(hashtext('haccp_week'||_store_id::text||ws::text));
IF EXISTS(SELECT 1 FROM public.haccp_week_reviews WHERE store_id=_store_id AND week_start=ws) THEN RAISE EXCEPTION 'Veckan är redan signerad'; END IF;
SELECT * INTO person FROM public.staff WHERE user_id=auth.uid() LIMIT 1;
nm:=nullif(trim(concat_ws(' ',person.first_name,person.last_name)),'');
IF nm IS NULL THEN RAISE EXCEPTION 'Kontot måste vara kopplat till personal med fullständigt namn'; END IF;
j:=public.haccp_week_get(_store_id,ws);
INSERT INTO public.haccp_week_reviews(store_id,week_start,comment,snapshot,signed_by_staff_id,signed_by_name,signed_by_user) VALUES(_store_id,ws,trim(_comment),j,person.id,nm,auth.uid());
RETURN public.haccp_week_get(_store_id,ws); END $$;
REVOKE EXECUTE ON FUNCTION public.haccp_week_sign(uuid,date,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.haccp_week_sign(uuid,date,text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.haccp_store_roles_set(_store_id uuid, _responsible uuid, _deputy uuid, _ph_min numeric, _ph_max numeric)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
PERFORM public.haccp_assert_access(_store_id,(now() AT TIME ZONE 'Europe/Stockholm')::date,false);
PERFORM public._feed_admin_check();
IF _ph_min IS NOT NULL AND _ph_max IS NOT NULL AND _ph_min>_ph_max THEN RAISE EXCEPTION 'Lägsta pH kan inte vara högre än högsta pH'; END IF;
UPDATE public.stores SET haccp_responsible_staff_id=_responsible,haccp_deputy_staff_id=_deputy,haccp_brine_ph_min=_ph_min,haccp_brine_ph_max=_ph_max WHERE id=_store_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.haccp_store_roles_set(uuid,uuid,uuid,numeric,numeric) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.haccp_store_roles_set(uuid,uuid,uuid,numeric,numeric) TO authenticated, service_role;