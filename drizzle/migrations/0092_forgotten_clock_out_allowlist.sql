CREATE TABLE public.clock_out_helpers (
  user_id uuid PRIMARY KEY,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.clock_out_helpers TO service_role;
ALTER TABLE public.clock_out_helpers ENABLE ROW LEVEL SECURITY;
INSERT INTO public.clock_out_helpers (user_id, note) VALUES ('d6283246-763f-436f-b393-1b919a264503', 'Caisa Carning');

CREATE OR REPLACE FUNCTION public.can_forgotten_clock_out() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.clock_out_helpers WHERE user_id = auth.uid())
$$;
REVOKE EXECUTE ON FUNCTION public.can_forgotten_clock_out() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_forgotten_clock_out() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_manual_punch(_store_id uuid, _legal_entity_id text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.can_forgotten_clock_out()
$$;

-- Sparar utstämplingen som nya manuella rader. Kontrollerar tillåtelselistan och att tiderna ligger efter instämplingen.
CREATE OR REPLACE FUNCTION public.forgotten_clock_out(_in_entry_id uuid, _rows jsonb, _note text) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE i public.time_entries; r jsonb; t text; at timestamptz; n int := 0; prev timestamptz;
BEGIN
  IF NOT public.can_forgotten_clock_out() THEN RAISE EXCEPTION 'Du har inte behörighet att stämpla ut åt personal'; END IF;
  SELECT * INTO i FROM public.time_entries WHERE id = _in_entry_id AND type = 'in';
  IF NOT FOUND THEN RAISE EXCEPTION 'Instämplingen finns inte'; END IF;
  IF jsonb_typeof(_rows) <> 'array' OR jsonb_array_length(_rows) NOT BETWEEN 1 AND 3 THEN RAISE EXCEPTION 'Ogiltiga stämplingar'; END IF;
  IF (_rows->-1->>'type') <> 'ut' THEN RAISE EXCEPTION 'Sista stämplingen måste vara ut'; END IF;
  prev := i.occurred_at;
  FOR r IN SELECT * FROM jsonb_array_elements(_rows) LOOP
    t := r->>'type'; at := (r->>'occurred_at')::timestamptz;
    IF t NOT IN ('rast_start', 'rast_slut', 'ut') THEN RAISE EXCEPTION 'Ogiltig stämplingstyp'; END IF;
    IF at < prev OR at > now() + interval '5 minutes' THEN RAISE EXCEPTION 'Tiderna måste ligga efter instämplingen och inte i framtiden'; END IF;
    prev := at;
    INSERT INTO public.time_entries (employee_id, store_id, legal_entity_id, work_site_id, type, occurred_at, source, created_by, note)
    VALUES (i.employee_id, i.store_id, i.legal_entity_id, i.work_site_id, t, at, 'manual', auth.uid(), coalesce(nullif(trim(_note), ''), 'Utstämplad av chef – glömd utstämpling'));
    n := n + 1;
  END LOOP;
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION public.forgotten_clock_out(uuid, jsonb, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.forgotten_clock_out(uuid, jsonb, text) TO authenticated, service_role;