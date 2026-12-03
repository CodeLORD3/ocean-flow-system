-- Omgång 3: testmarkering, efterregistrerad mottagningstemperatur och partiväljare för etiketter.
ALTER TABLE public.lots
  ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS test_reason text,
  ADD COLUMN IF NOT EXISTS test_marked_by uuid,
  ADD COLUMN IF NOT EXISTS test_marked_at timestamptz,
  ADD COLUMN IF NOT EXISTS receiving_temp_measured_at timestamptz,
  ADD COLUMN IF NOT EXISTS receiving_temp_source text,
  ADD COLUMN IF NOT EXISTS receiving_temp_recorded_at timestamptz,
  ADD COLUMN IF NOT EXISTS receiving_temp_recorded_by uuid;
ALTER TABLE public.label_print_log
  ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS test_reason text,
  ADD COLUMN IF NOT EXISTS test_marked_by uuid,
  ADD COLUMN IF NOT EXISTS test_marked_at timestamptz;
CREATE INDEX IF NOT EXISTS lots_is_test_idx ON public.lots (id) WHERE is_test;

CREATE OR REPLACE FUNCTION public.can_mark_test(_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _user_id IS NOT NULL AND (public.has_role(_user_id, 'owner'::app_role) OR public.is_platform_admin(_user_id))
$$;
REVOKE EXECUTE ON FUNCTION public.can_mark_test(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_mark_test(uuid) TO authenticated, service_role;

-- Testmarkeringen får bara ändras av ägare eller plattformsadministratör (inloggade anrop).
CREATE OR REPLACE FUNCTION public.guard_test_mark() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT NEW.is_test AND NEW.test_reason IS NULL AND NEW.test_marked_by IS NULL AND NEW.test_marked_at IS NULL THEN RETURN NEW; END IF;
  ELSIF NEW.is_test IS NOT DISTINCT FROM OLD.is_test AND NEW.test_reason IS NOT DISTINCT FROM OLD.test_reason
     AND NEW.test_marked_by IS NOT DISTINCT FROM OLD.test_marked_by AND NEW.test_marked_at IS NOT DISTINCT FROM OLD.test_marked_at THEN
    RETURN NEW;
  END IF;
  IF auth.uid() IS NOT NULL AND NOT public.can_mark_test(auth.uid()) THEN
    RAISE EXCEPTION 'Bara ägare eller plattformsadministratör får ändra testmarkeringen';
  END IF;
  IF NEW.is_test AND nullif(trim(coalesce(NEW.test_reason, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Ange orsak till testmarkeringen';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS lots_guard_test_mark ON public.lots;
CREATE TRIGGER lots_guard_test_mark BEFORE INSERT OR UPDATE ON public.lots FOR EACH ROW EXECUTE FUNCTION public.guard_test_mark();
DROP TRIGGER IF EXISTS label_print_log_guard_test_mark ON public.label_print_log;
CREATE TRIGGER label_print_log_guard_test_mark BEFORE INSERT OR UPDATE ON public.label_print_log FOR EACH ROW EXECUTE FUNCTION public.guard_test_mark();

CREATE OR REPLACE FUNCTION public.set_test_mark(_kind text, _id uuid, _is_test boolean, _reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int;
BEGIN
  IF NOT public.can_mark_test(auth.uid()) THEN RAISE EXCEPTION 'Bara ägare eller plattformsadministratör får ändra testmarkeringen'; END IF;
  IF nullif(trim(coalesce(_reason, '')), '') IS NULL THEN RAISE EXCEPTION 'Ange orsak'; END IF;
  IF _kind = 'parti' THEN
    UPDATE public.lots SET is_test = _is_test, test_reason = trim(_reason), test_marked_by = auth.uid(), test_marked_at = now() WHERE id = _id;
  ELSIF _kind = 'etikettutskrift' THEN
    UPDATE public.label_print_log SET is_test = _is_test, test_reason = trim(_reason), test_marked_by = auth.uid(), test_marked_at = now() WHERE id = _id;
  ELSE RAISE EXCEPTION 'Okänd posttyp'; END IF;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN RAISE EXCEPTION 'Posten finns inte'; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.set_test_mark(text, uuid, boolean, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_test_mark(text, uuid, boolean, text) TO authenticated, service_role;

-- Mottagningstemperatur: registreringstid och registrerare sätts av databasen; inloggade måste ange mättid och källa.
CREATE OR REPLACE FUNCTION public.lots_receiving_temp_meta() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.receiving_temp_c IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.receiving_temp_c IS DISTINCT FROM OLD.receiving_temp_c) THEN
    IF auth.uid() IS NOT NULL THEN
      IF NEW.receiving_temp_measured_at IS NULL OR nullif(trim(coalesce(NEW.receiving_temp_source, '')), '') IS NULL THEN
        RAISE EXCEPTION 'Ange mättid och källa för mottagningstemperaturen';
      END IF;
      IF NEW.receiving_temp_measured_at > now() + interval '5 minutes' THEN
        RAISE EXCEPTION 'Mättiden kan inte ligga i framtiden';
      END IF;
    END IF;
    NEW.receiving_temp_recorded_at := now();
    NEW.receiving_temp_recorded_by := auth.uid();
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS lots_receiving_temp_meta ON public.lots;
CREATE TRIGGER lots_receiving_temp_meta BEFORE INSERT OR UPDATE ON public.lots FOR EACH ROW EXECUTE FUNCTION public.lots_receiving_temp_meta();

-- Efterregistrerad: registrerad en senare dag (svensk tid) än mätdagen, eller mättid okänd.
CREATE OR REPLACE FUNCTION public.receiving_temp_late(_measured timestamptz, _recorded timestamptz) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT _measured IS NULL OR (_recorded IS NOT NULL AND (_recorded AT TIME ZONE 'Europe/Stockholm')::date > (_measured AT TIME ZONE 'Europe/Stockholm')::date)
$$;

CREATE OR REPLACE FUNCTION public.haccp_lot_flags(_lot_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce((SELECT jsonb_build_object(
    'test', l.is_test, 'test_orsak', CASE WHEN l.is_test THEN l.test_reason END,
    'efterregistrerad', l.receiving_temp_c IS NOT NULL AND public.receiving_temp_late(l.receiving_temp_measured_at, l.receiving_temp_recorded_at),
    'temperatur_mattid', l.receiving_temp_measured_at, 'temperatur_kalla', l.receiving_temp_source, 'temperatur_registrerad', l.receiving_temp_recorded_at)
    FROM public.lots l WHERE l.id = _lot_id), '{}'::jsonb)
$$;
REVOKE EXECUTE ON FUNCTION public.haccp_lot_flags(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.haccp_lot_flags(uuid) TO authenticated, service_role;

-- Läser markeringarna på en signerad journal utan att ändra den sparade ögonblicksbilden.
CREATE OR REPLACE FUNCTION public.haccp_flag_sections(_snap jsonb) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN jsonb_typeof(_snap->'sections') IS DISTINCT FROM 'array' THEN _snap ELSE
    jsonb_set(_snap, '{sections}', coalesce((SELECT jsonb_agg(CASE WHEN jsonb_typeof(sec->'auto_rader') = 'array' THEN sec || jsonb_build_object('auto_rader',
      coalesce((SELECT jsonb_agg(CASE WHEN item ? 'lot_id' AND item->>'lot_id' ~* '^[0-9a-f-]{36}$' THEN item || public.haccp_lot_flags((item->>'lot_id')::uuid) ELSE item END ORDER BY ord)
        FROM jsonb_array_elements(sec->'auto_rader') WITH ORDINALITY AS x(item, ord)), '[]'::jsonb)) ELSE sec END ORDER BY so)
      FROM jsonb_array_elements(_snap->'sections') WITH ORDINALITY AS s(sec, so)), '[]'::jsonb)) END
$$;
REVOKE EXECUTE ON FUNCTION public.haccp_flag_sections(jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.haccp_flag_sections(jsonb) TO authenticated, service_role;

-- Partiväljare för etiketter: butikens och täckta butikers lager, med saldo eller mottagna senaste 14 dagarna och inte passerat bäst före.
CREATE OR REPLACE FUNCTION public.label_lot_choices(_store_id uuid, _q text DEFAULT NULL, _latin text DEFAULT NULL, _art text DEFAULT NULL)
RETURNS TABLE(id uuid, lot_number text, product_name text, sku text, supplier_name text, commercial_name text, latin_name text,
  catch_area text, fishing_gear text, fishing_gear_code text, production_method text, produced_on date, best_before date,
  quantity_kg numeric, saldo_kg numeric, senast_mottagen timestamptz, samma_art boolean, is_test boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE ids uuid[]; q text := nullif(trim(coalesce(_q, '')), ''); today date := (now() AT TIME ZONE 'Europe/Stockholm')::date;
BEGIN
  IF _store_id IS NULL OR NOT public.can_see_store(_store_id) THEN RAISE EXCEPTION 'Ingen behörighet till butiken'; END IF;
  SELECT array_append(coalesce(s.haccp_covers_store_ids, '{}'::uuid[]), s.id) INTO ids FROM public.stores s WHERE s.id = _store_id;
  RETURN QUERY
  WITH m AS (
    SELECT sm.lot_id, sum(sm.quantity_kg) AS kg, sum(coalesce(sm.quantity_pieces, 0)) AS st,
      max(sm.created_at) FILTER (WHERE sm.quantity_kg > 0 OR sm.quantity_pieces > 0) AS inn
    FROM public.stock_movements sm JOIN public.storage_locations sl ON sl.id = sm.location_id
    WHERE sl.store_id = ANY(ids) AND sm.lot_id IS NOT NULL GROUP BY sm.lot_id
  )
  SELECT l.id, l.lot_number, p.name, p.sku, su.name, l.commercial_name, l.latin_name, l.catch_area, l.fishing_gear, l.fishing_gear_code,
    l.production_method, l.produced_on, l.best_before, l.quantity_kg, round(m.kg, 1), m.inn,
    (nullif(_latin, '') IS NOT NULL AND lower(coalesce(l.latin_name, '')) = lower(_latin))
      OR (nullif(_art, '') IS NOT NULL AND (l.commercial_name ILIKE _art || '%' OR p.name ILIKE _art || '%')),
    l.is_test
  FROM m JOIN public.lots l ON l.id = m.lot_id LEFT JOIN public.products p ON p.id = l.product_id LEFT JOIN public.suppliers su ON su.id = l.supplier_id
  WHERE coalesce(l.status, '') <> 'avslutad'
    AND (m.kg > 0 OR m.st > 0 OR (m.inn >= now() - interval '14 days' AND (l.best_before IS NULL OR l.best_before >= today)))
    AND (q IS NULL OR l.lot_number ILIKE '%' || q || '%' OR p.name ILIKE '%' || q || '%' OR p.sku ILIKE '%' || q || '%'
      OR l.commercial_name ILIKE '%' || q || '%' OR su.name ILIKE '%' || q || '%')
  ORDER BY 17 DESC, m.inn DESC NULLS LAST, l.lot_number
  LIMIT 60;
END $$;
REVOKE EXECUTE ON FUNCTION public.label_lot_choices(uuid, text, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.label_lot_choices(uuid, text, text, text) TO authenticated, service_role;

-- Dagsjournalen: lägg till markeringarna (test, efterregistrerad) på partirader, även på signerade journaler vid läsning.
DO $do$
DECLARE f text := pg_get_functiondef('public.haccp_day_build'::regproc);
  a text := 'RETURN r.snapshot||jsonb_build_object(';
  b text := $s$'sparr_avvikelser',public.haccp_lot_holds((item->>'lot_id')::uuid))$s$;
BEGIN
  IF position('haccp_lot_flags' in f) > 0 THEN RETURN; END IF;
  IF position(a in f) = 0 OR position(b in f) = 0 THEN RAISE EXCEPTION 'haccp_day_build har oväntat innehåll'; END IF;
  f := replace(f, a, 'RETURN public.haccp_flag_sections(r.snapshot)||jsonb_build_object(');
  f := replace(f, b, b || $s$||public.haccp_lot_flags((item->>'lot_id')::uuid)$s$);
  EXECUTE f;
END $do$;