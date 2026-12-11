CREATE OR REPLACE FUNCTION public.haccp_ccp_limits()
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT jsonb_build_object('core_min_c', 75, 'chill_max_c', 8, 'chill_max_minutes', 240, 'ice_tolerance_c', 0.5)
$$;

CREATE OR REPLACE FUNCTION public.evaluate_chilling_record()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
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
  IF NEW.end_temp_c > 8 THEN
    breach := true;
    reason := format('Nedkylningen slutade pa %s grader, gransen ar 8 grader.', NEW.end_temp_c);
  ELSIF mins > 240 THEN
    breach := true;
    reason := format('Nedkylningen tog %s minuter, gransen ar 240 minuter.', ROUND(mins));
  END IF;
  NEW.status := CASE WHEN breach THEN 'avvikelse' ELSE 'godkand' END;
  IF breach AND (NEW.deviation_id IS NULL OR EXISTS(SELECT 1 FROM public.deviations WHERE id=NEW.deviation_id AND closed_at IS NOT NULL)) THEN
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

CREATE OR REPLACE FUNCTION public.haccp_store_measurers(_store_id uuid)
RETURNS TABLE(id uuid, name text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.haccp_can_late_register() OR NOT public.can_see_store(_store_id) THEN RAISE EXCEPTION 'Ingen behörighet för butiken'; END IF;
  RETURN QUERY
  SELECT s.id, trim(concat_ws(' ', s.first_name, s.last_name)) AS name FROM public.staff s
  WHERE s.store_id = _store_id
     OR s.legal_entity_id = (SELECT legal_entity_id FROM public.stores WHERE stores.id = _store_id)
     OR s.id IN (SELECT cr.measured_by FROM public.control_records cr JOIN public.control_points cp ON cp.id = cr.control_point_id WHERE cp.store_id = _store_id)
     OR s.id IN (SELECT r.signed_by_staff_id FROM public.haccp_day_reviews r WHERE r.store_id = _store_id)
     OR s.id IN (SELECT c.staff_id FROM public.store_cleaning_signatures c WHERE c.store_id = _store_id)
  ORDER BY 2;
END $$;
REVOKE EXECUTE ON FUNCTION public.haccp_store_measurers(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.haccp_store_measurers(uuid) TO authenticated, service_role;