CREATE FUNCTION public.manual_stamp_reason_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.source IN ('manual','correction') AND public.can_forgotten_clock_out() THEN
  NEW.note:=btrim(regexp_replace(replace(coalesce(NEW.note,''),chr(160),' '),'[[:space:]]+',' ','g'));
  IF char_length(NEW.note)<3 THEN RAISE EXCEPTION 'Skriv en orsak (minst 3 tecken)'; END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.manual_stamp_reason_guard() FROM public,anon,authenticated;
CREATE TRIGGER time_entries_manual_00_reason BEFORE INSERT ON public.time_entries FOR EACH ROW EXECUTE FUNCTION public.manual_stamp_reason_guard();

DO $$
DECLARE signature text; definition text; guarded text;
BEGIN
 FOREACH signature IN ARRAY ARRAY['public.manual_stamp_apply(text,jsonb,text)','public.manual_stamp_apply_day(jsonb,text)','public.manual_clock_in(uuid,uuid,jsonb,text)','public.forgotten_clock_out(uuid,jsonb,text)','public.correct_time_entries(jsonb,text)'] LOOP
  definition:=pg_get_functiondef(signature::regprocedure);
  guarded:=regexp_replace(definition,E'BEGIN\n',E'BEGIN\n IF public.can_forgotten_clock_out() THEN\n  _note:=btrim(regexp_replace(replace(coalesce(_note,\'\'),chr(160),\' \'),\'[[:space:]]+\',\' \',\'g\'));\n  IF char_length(_note)<3 THEN RAISE EXCEPTION \'Skriv en orsak (minst 3 tecken)\'; END IF;\n END IF;\n');
  IF guarded=definition THEN RAISE EXCEPTION 'Expected function body missing: %',signature; END IF;
  EXECUTE guarded;
 END LOOP;
END $$;

DO $$
DECLARE definition text; guarded text;
BEGIN
 definition:=pg_get_functiondef('public.manual_stamp_audit_after()'::regprocedure);
 guarded:=replace(definition,' INSERT INTO public.payroll_retro_adjustments(',E' txt:=txt||CASE WHEN nullif(btrim(a.reason),\'\') IS NOT NULL THEN \' Orsak: \'||a.reason ELSE \'\' END;\n INSERT INTO public.payroll_retro_adjustments(');
 IF guarded=definition THEN RAISE EXCEPTION 'Expected retro annotation assignment missing'; END IF;
 EXECUTE guarded;
END $$;