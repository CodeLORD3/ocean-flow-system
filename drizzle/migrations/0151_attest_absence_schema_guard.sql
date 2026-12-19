CREATE OR REPLACE FUNCTION public.attest_day_has_absence(_employee_id uuid, _date date)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
           SELECT 1 FROM public.absence_days d
             JOIN public.absence_requests r ON r.id = d.request_id
            WHERE d.employee_id = _employee_id AND d.date = _date AND r.status = 'approved')
      OR EXISTS (
           SELECT 1 FROM public.sick_periods s
            WHERE s.employee_id = _employee_id AND s.first_day <= _date
              AND (s.last_day IS NULL OR s.last_day >= _date));
$$;
REVOKE ALL ON FUNCTION public.attest_day_has_absence(uuid, date) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.attestations_absence_schema_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  new_schema boolean := false;
BEGIN
  -- Bara ett NYTT beslut om schematid prövas: gamla beslut och övriga uppdateringar rörs inte.
  IF NEW.status = 'approved' AND NEW.basis = 'schema'
     AND (OLD.status IS DISTINCT FROM 'approved' OR OLD.basis IS DISTINCT FROM 'schema') THEN
    new_schema := true;
  ELSIF NEW.part_decisions IS DISTINCT FROM OLD.part_decisions THEN
    SELECT EXISTS (
      SELECT 1 FROM jsonb_each(COALESCE(NEW.part_decisions, '{}'::jsonb)) n
       WHERE n.value->>'decision' = 'schema'
         AND COALESCE(OLD.part_decisions->n.key->>'decision', '') <> 'schema')
      INTO new_schema;
  END IF;
  IF new_schema AND public.attest_day_has_absence(NEW.employee_id, NEW.date) THEN
    RAISE EXCEPTION 'Dagen har registrerad frånvaro. Schematid kan inte godkännas som arbete. Välj stämplad tid eller Justera tid.';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.attestations_absence_schema_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS attestations_absence_schema_guard ON public.attestations;
CREATE TRIGGER attestations_absence_schema_guard
  BEFORE UPDATE ON public.attestations
  FOR EACH ROW EXECUTE FUNCTION public.attestations_absence_schema_guard();