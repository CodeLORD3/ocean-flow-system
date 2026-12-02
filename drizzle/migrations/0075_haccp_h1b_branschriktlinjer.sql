CREATE OR REPLACE FUNCTION public.evaluate_cooking_record()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE dev uuid; BEGIN
IF NEW.cook_end < NEW.cook_start THEN RAISE EXCEPTION 'Kokningens sluttid måste vara efter starttiden'; END IF;
NEW.status:=CASE WHEN NEW.core_temp_c>=75 THEN 'godkand' ELSE 'avvikelse' END;
IF NEW.status='avvikelse' AND NEW.deviation_id IS NULL THEN
INSERT INTO public.deviations(source,source_id,title,description,created_by,store_id) VALUES('cooking_record',NEW.id::text,'Kokning under 75 grader',format('Kärntemperatur %s grader. Minst 75 grader krävs.',NEW.core_temp_c),NEW.recorded_by,(SELECT sl.store_id FROM public.stock_movements sm JOIN public.storage_locations sl ON sl.id=sm.location_id WHERE sm.lot_id=NEW.lot_id ORDER BY sm.created_at LIMIT 1)) RETURNING id INTO dev;
NEW.deviation_id:=dev; END IF; NEW.updated_at:=now(); RETURN NEW; END $function$;

CREATE OR REPLACE FUNCTION public.evaluate_chilling_record()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  mins numeric;
  breach boolean := false;
  reason text;
  lot_no text;
  dev_id uuid;
BEGIN
  IF NEW.end_at <= NEW.start_at THEN
    RAISE EXCEPTION 'Nedkylningen slutar innan den borjar.';
  END IF;
  mins := EXTRACT(EPOCH FROM (NEW.end_at - NEW.start_at)) / 60;
  NEW.duration_minutes := ROUND(mins);
  IF NEW.end_temp_c > 4 THEN
    breach := true;
    reason := format('Nedkylningen slutade pa %s grader, gransen ar 4 grader.', NEW.end_temp_c);
  ELSIF mins > 240 THEN
    breach := true;
    reason := format('Nedkylningen tog %s minuter, gransen ar 240 minuter.', ROUND(mins));
  END IF;
  NEW.status := CASE WHEN breach THEN 'avvikelse' ELSE 'godkand' END;
  IF breach AND NEW.deviation_id IS NULL THEN
    SELECT lot_number INTO lot_no FROM public.lots WHERE id = NEW.lot_id;
    INSERT INTO public.deviations (source, source_id, title, description, created_by)
    VALUES ('chilling_record', NEW.id::text,
            'Nedkylning kokta skaldjur ' || COALESCE(lot_no, ''),
            COALESCE(NEW.comment || ' — ', '') || reason,
            NEW.recorded_by)
    RETURNING id INTO dev_id;
    NEW.deviation_id := dev_id;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.haccp_day_get(_store_id uuid, _day date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE d date:=coalesce(_day,(now() AT TIME ZONE 'Europe/Stockholm')::date); r record; ids uuid[]; sec jsonb:='[]'; rows jsonb; st text; k text; title text; cp record; cr jsonb; n int; bad boolean; missing boolean; cooked uuid[]; produced uuid[]; signedclean boolean; settings record;
BEGIN
PERFORM public.haccp_assert_access(_store_id,d);
SELECT * INTO settings FROM public.stores WHERE id=_store_id;
ids:=array_append(settings.haccp_covers_store_ids,_store_id);
SELECT * INTO r FROM public.haccp_day_reviews WHERE store_id=_store_id AND day=d;
IF r.status='signerad' THEN RETURN r.snapshot||jsonb_build_object('status','signerad','signed_by_name',r.signed_by_name,'signed_at',r.signed_at,'can_see_history',public.haccp_can_see_history(),'required',(public.haccp_day_status(_store_id,d)->'required'),'settings',jsonb_build_object('required',settings.haccp_signoff_required,'from',settings.haccp_signoff_from,'covers',settings.haccp_covers_store_ids),'can_manage_settings',public.is_platform_admin(auth.uid()) OR public.is_staff_manager()); END IF;
SELECT coalesce(array_agg(DISTINCT lt.to_lot_id),'{}'::uuid[]) INTO cooked FROM public.lot_transformations lt JOIN public.stock_transformations t ON t.target_lot_id=lt.to_lot_id AND t.source_lot_id=lt.from_lot_id WHERE t.store_id=ANY(ids) AND t.transform_kind='bearbeta' AND (t.performed_at AT TIME ZONE 'Europe/Stockholm')::date=d;
SELECT coalesce(array_agg(DISTINCT t.target_lot_id),'{}'::uuid[]) INTO produced FROM public.stock_transformations t WHERE t.store_id=ANY(ids) AND (t.performed_at AT TIME ZONE 'Europe/Stockholm')::date=d AND t.target_lot_id IS NOT NULL;
FOREACH k IN ARRAY ARRAY['mottagning','temperatur','kokning','nedkylning','rengoring','markning','hallbarhet','ovriga_kontroller','avvikelser'] LOOP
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
IF k='temperatur' AND rows='[]' THEN missing:=true; END IF;
IF k='rengoring' THEN
SELECT EXISTS(SELECT 1 FROM public.store_cleaning_signatures WHERE store_id=_store_id AND dag=d AND undone_at IS NULL) INTO signedclean;
IF NOT signedclean THEN missing:=true; END IF;
SELECT rows||coalesce(jsonb_agg(jsonb_build_object('stadning',staff_name,'signerad',signed_at)),'[]') INTO rows FROM public.store_cleaning_signatures WHERE store_id=_store_id AND dag=d AND undone_at IS NULL;
END IF;
IF missing AND st<>'avvikelse' THEN st:='saknas'; END IF;
ELSIF k IN ('kokning','nedkylning') THEN
title:=CASE k WHEN 'kokning' THEN 'Kokning (CCP 1)' ELSE 'Nedkylning (CCP 2)' END;
IF k='kokning' THEN
SELECT coalesce(jsonb_agg(jsonb_build_object('lot_id',l.id,'parti',l.lot_number,'vara',p.name,'journaler',coalesce((SELECT jsonb_agg(jsonb_build_object('start',c.cook_start,'slut',c.cook_end,'temperatur',c.core_temp_c,'status',c.status)) FROM public.cooking_records c WHERE c.lot_id=l.id),'[]'))),'[]') INTO rows FROM public.lots l JOIN public.products p ON p.id=l.product_id WHERE l.id=ANY(cooked);
SELECT EXISTS(SELECT 1 FROM unnest(cooked) a WHERE NOT EXISTS(SELECT 1 FROM public.cooking_records c WHERE c.lot_id=a)),EXISTS(SELECT 1 FROM public.cooking_records WHERE lot_id=ANY(cooked) AND status='avvikelse') INTO missing,bad;
ELSE
SELECT coalesce(jsonb_agg(jsonb_build_object('lot_id',l.id,'parti',l.lot_number,'vara',p.name,'journaler',coalesce((SELECT jsonb_agg(jsonb_build_object('start',c.start_at,'slut',c.end_at,'temperatur',c.end_temp_c,'minuter',c.duration_minutes,'status',c.status)) FROM public.chilling_records c WHERE c.lot_id=l.id),'[]'))),'[]') INTO rows FROM public.lots l JOIN public.products p ON p.id=l.product_id WHERE l.id=ANY(cooked);
SELECT EXISTS(SELECT 1 FROM unnest(cooked) a WHERE NOT EXISTS(SELECT 1 FROM public.chilling_records c WHERE c.lot_id=a)),EXISTS(SELECT 1 FROM public.chilling_records WHERE lot_id=ANY(cooked) AND status='avvikelse') INTO missing,bad;
END IF;
st:=CASE WHEN bad THEN 'avvikelse' WHEN missing THEN 'saknas' WHEN cardinality(cooked)=0 THEN 'inget_idag' ELSE 'ok' END;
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