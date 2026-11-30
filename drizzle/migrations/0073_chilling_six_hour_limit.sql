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

  IF NEW.end_temp_c > 8 THEN
    breach := true;
    reason := format('Nedkylningen slutade pa %s grader, gransen ar 8 grader.', NEW.end_temp_c);
  ELSIF mins > 360 THEN
    breach := true;
    reason := format('Nedkylningen tog %s minuter, gransen ar 360 minuter.', ROUND(mins));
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