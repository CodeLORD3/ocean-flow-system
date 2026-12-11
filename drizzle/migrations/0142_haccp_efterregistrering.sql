ALTER TABLE public.control_records
  ADD COLUMN entered_at timestamptz,
  ADD COLUMN entered_by uuid,
  ADD COLUMN entered_by_name text,
  ADD COLUMN entry_basis text,
  ADD COLUMN measured_by_name text;
COMMENT ON COLUMN public.control_records.entered_at IS 'Efterregistrering: när posten fördes in (NULL = vanlig registrering)';
COMMENT ON COLUMN public.control_records.entry_basis IS 'Efterregistrering: underlag posten bygger på';

ALTER TABLE public.deviations
  ADD COLUMN actions_filled_by uuid,
  ADD COLUMN actions_filled_by_name text,
  ADD COLUMN actions_filled_at timestamptz;

CREATE OR REPLACE FUNCTION public.deviations_track_actions()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND (
     NEW.immediate_action IS DISTINCT FROM OLD.immediate_action OR NEW.root_cause IS DISTINCT FROM OLD.root_cause
     OR NEW.corrective_action IS DISTINCT FROM OLD.corrective_action OR NEW.verification IS DISTINCT FROM OLD.verification) THEN
    NEW.actions_filled_by := auth.uid();
    NEW.actions_filled_by_name := (SELECT nullif(trim(concat_ws(' ', first_name, last_name)), '') FROM public.staff WHERE user_id = auth.uid() LIMIT 1);
    NEW.actions_filled_at := now();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER deviations_track_actions BEFORE UPDATE ON public.deviations FOR EACH ROW EXECUTE FUNCTION public.deviations_track_actions();

CREATE OR REPLACE FUNCTION public.haccp_can_late_register()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND (public.is_staff_manager() OR public.is_platform_admin(auth.uid()))
$$;
REVOKE EXECUTE ON FUNCTION public.haccp_can_late_register() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.haccp_can_late_register() TO authenticated, service_role;

-- Gränser för kokning/nedkylning, samma värden som evaluate_cooking_record och evaluate_chilling_record använder (fasta där, inte butiksinställningar).
CREATE OR REPLACE FUNCTION public.haccp_ccp_limits()
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT jsonb_build_object('core_min_c', 75, 'chill_max_c', 4, 'chill_max_minutes', 240, 'ice_tolerance_c', 0.5)
$$;
GRANT EXECUTE ON FUNCTION public.haccp_ccp_limits() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.haccp_late_register_temps(_store_id uuid, _measured_at timestamptz, _measured_by uuid, _basis text, _values jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v jsonb; cp record; who text; me text; out jsonb := '[]'; rid uuid; rstatus text;
BEGIN
  IF NOT public.haccp_can_late_register() OR NOT public.can_see_store(_store_id) THEN RAISE EXCEPTION 'Bara admin och butikschef får efterregistrera'; END IF;
  IF _measured_at IS NULL OR _measured_at > now() THEN RAISE EXCEPTION 'Mättiden får inte ligga i framtiden'; END IF;
  IF length(trim(coalesce(_basis, ''))) < 3 THEN RAISE EXCEPTION 'Ange underlag'; END IF;
  SELECT nullif(trim(concat_ws(' ', first_name, last_name)), '') INTO who FROM public.staff WHERE id = _measured_by;
  IF who IS NULL THEN RAISE EXCEPTION 'Välj vem som mätte'; END IF;
  SELECT nullif(trim(concat_ws(' ', first_name, last_name)), '') INTO me FROM public.staff WHERE user_id = auth.uid() LIMIT 1;
  IF jsonb_typeof(_values) <> 'array' OR jsonb_array_length(_values) = 0 THEN RAISE EXCEPTION 'Fyll i minst ett värde'; END IF;
  IF _measured_at < now() - interval '24 hours' THEN PERFORM set_config('haccp.late_entry_old', '1', true); END IF;
  FOR v IN SELECT * FROM jsonb_array_elements(_values) LOOP
    SELECT * INTO cp FROM public.control_points WHERE id = (v->>'control_point_id')::uuid AND store_id = _store_id AND active AND unit = '°C';
    IF NOT FOUND THEN RAISE EXCEPTION 'Kontrollpunkten hör inte till butiken'; END IF;
    IF (v->>'value') IS NULL THEN RAISE EXCEPTION 'Värde saknas för %', cp.name; END IF;
    IF EXISTS (SELECT 1 FROM public.control_records WHERE control_point_id = cp.id AND date_trunc('minute', measured_at) = date_trunc('minute', _measured_at)) THEN
      RAISE EXCEPTION 'Det finns redan en mätning för % kl %', cp.name, to_char(_measured_at AT TIME ZONE 'Europe/Stockholm', 'YYYY-MM-DD HH24:MI');
    END IF;
    INSERT INTO public.control_records (control_point_id, value_numeric, measured_at, measured_by, measured_by_name, comment, entered_at, entered_by, entered_by_name, entry_basis)
    VALUES (cp.id, (v->>'value')::numeric, _measured_at, _measured_by, who, 'Efterregistrerad. Underlag: ' || trim(_basis), now(), auth.uid(), me, trim(_basis))
    RETURNING id, status INTO rid, rstatus;
    out := out || jsonb_build_array(jsonb_build_object('id', rid, 'namn', cp.name, 'status', rstatus));
  END LOOP;
  PERFORM set_config('haccp.late_entry_old', '', true);
  RETURN out;
END $$;
REVOKE EXECUTE ON FUNCTION public.haccp_late_register_temps(uuid, timestamptz, uuid, text, jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.haccp_late_register_temps(uuid, timestamptz, uuid, text, jsonb) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.ai_trigger_dispatch()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  begin
    if TG_TABLE_NAME in ('control_records','deviations') and coalesce(current_setting('haccp.late_entry_old', true), '') = '1' then
      return NEW;
    end if;
    if TG_TABLE_NAME = 'customer_orders' then
      perform ai_trigger_fire('kundorder_24h','customer_orders',NEW.id::text);
      if NEW.source = 'shopify' then
        perform ai_trigger_fire('shopify_stor_order','customer_orders',NEW.id::text);
      end if;
    elsif TG_TABLE_NAME = 'deviations' then
      perform ai_trigger_fire('avvikelse','deviations',NEW.id::text);
    elsif TG_TABLE_NAME = 'control_records' then
      if NEW.status = 'avvikelse' and NEW.value_numeric is not null
         and not (NEW.entered_at is not null and NEW.measured_at < now() - interval '24 hours') then
        perform ai_trigger_fire('temperaturavvikelse','control_records',NEW.id::text);
      end if;
    elsif TG_TABLE_NAME = 'stock_negative_flags' then
      perform ai_trigger_fire('negativt_lager','stock_negative_flags',NEW.id::text);
    elsif TG_TABLE_NAME = 'purchase_reports' then
      if coalesce(NEW.total_amount,0) > 50000 then
        perform ai_trigger_fire('stort_inkop','purchase_reports',NEW.id::text);
      end if;
    end if;
  exception when others then null;
  end;
  return NEW;
end $function$;

CREATE OR REPLACE FUNCTION public.instrument_ice_tests_fill()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
NEW.store_id:=(SELECT store_id FROM public.instruments WHERE id=NEW.instrument_id);
IF NEW.store_id IS NULL THEN RAISE EXCEPTION 'Termometern saknar butik'; END IF;
IF nullif(trim(NEW.measured_by_name),'') IS NULL THEN RAISE EXCEPTION 'Ange vem som mätte'; END IF;
IF NEW.tested_on > (now() AT TIME ZONE 'Europe/Stockholm')::date THEN RAISE EXCEPTION 'Testdatum får inte ligga i framtiden'; END IF;
NEW.approved := abs(NEW.reading_c) <= (public.haccp_ccp_limits()->>'ice_tolerance_c')::numeric;
IF NOT NEW.approved AND nullif(trim(NEW.action),'') IS NULL THEN RAISE EXCEPTION 'Testet är inte godkänt. Ange åtgärd.'; END IF;
NEW.created_by:=auth.uid(); RETURN NEW; END $function$;

CREATE TABLE public.haccp_cook_journal (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id),
  cooked_on date NOT NULL,
  product_id uuid NOT NULL REFERENCES public.products(id),
  sheet_ref text NOT NULL,
  batch text,
  weight_kg numeric(10,1),
  cook_done_at timestamptz NOT NULL,
  core_temp_c numeric(5,1) NOT NULL,
  chill_start_at timestamptz,
  chill_end_at timestamptz,
  chill_end_temp_c numeric(5,1),
  chill_minutes integer,
  measured_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  measured_by_name text NOT NULL,
  basis text,
  lot_id uuid REFERENCES public.lots(id) ON DELETE SET NULL,
  core_status text NOT NULL DEFAULT 'godkand',
  chill_status text,
  status text NOT NULL DEFAULT 'godkand',
  deviation_id uuid REFERENCES public.deviations(id) ON DELETE SET NULL,
  is_late boolean NOT NULL DEFAULT false,
  entered_at timestamptz NOT NULL DEFAULT now(),
  entered_by uuid DEFAULT auth.uid(),
  entered_by_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX haccp_cook_journal_store_day ON public.haccp_cook_journal (store_id, cooked_on DESC);
CREATE INDEX haccp_cook_journal_product ON public.haccp_cook_journal (product_id);
CREATE INDEX haccp_cook_journal_lot ON public.haccp_cook_journal (lot_id);
CREATE INDEX haccp_cook_journal_dev ON public.haccp_cook_journal (deviation_id);
CREATE INDEX haccp_cook_journal_staff ON public.haccp_cook_journal (measured_by);
CREATE UNIQUE INDEX haccp_cook_journal_unique ON public.haccp_cook_journal (store_id, sheet_ref, coalesce(batch, ''), cook_done_at);

CREATE OR REPLACE FUNCTION public.haccp_cook_journal_evaluate()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE lim jsonb := public.haccp_ccp_limits(); today date := (now() AT TIME ZONE 'Europe/Stockholm')::date; reasons text[] := '{}'; pname text; dev uuid;
BEGIN
  NEW.entered_at := now(); NEW.entered_by := auth.uid();
  NEW.entered_by_name := (SELECT nullif(trim(concat_ws(' ', first_name, last_name)), '') FROM public.staff WHERE user_id = auth.uid() LIMIT 1);
  IF nullif(trim(NEW.sheet_ref), '') IS NULL THEN RAISE EXCEPTION 'Ange kokbladets Blad-ID eller partireferens'; END IF;
  IF nullif(trim(NEW.measured_by_name), '') IS NULL THEN RAISE EXCEPTION 'Ange vem som mätte'; END IF;
  IF NEW.cooked_on > today OR NEW.cook_done_at > now() OR NEW.chill_start_at > now() OR NEW.chill_end_at > now() THEN RAISE EXCEPTION 'Tiden får inte ligga i framtiden'; END IF;
  IF (NEW.chill_start_at IS NULL) <> (NEW.chill_end_at IS NULL) OR (NEW.chill_end_at IS NOT NULL AND NEW.chill_end_temp_c IS NULL) THEN RAISE EXCEPTION 'Ange nedkylningens start, slut och sluttemperatur'; END IF;
  IF NEW.chill_end_at IS NOT NULL AND NEW.chill_end_at <= NEW.chill_start_at THEN RAISE EXCEPTION 'Nedkylningen slutar innan den börjar'; END IF;
  NEW.is_late := NEW.cooked_on < today;
  IF NEW.is_late AND length(trim(coalesce(NEW.basis, ''))) < 3 THEN RAISE EXCEPTION 'Ange underlag för efterregistreringen'; END IF;
  NEW.core_status := CASE WHEN NEW.core_temp_c >= (lim->>'core_min_c')::numeric THEN 'godkand' ELSE 'avvikelse' END;
  IF NEW.core_status = 'avvikelse' THEN reasons := reasons || format('Kärntemperatur %s grader, minst %s grader krävs.', NEW.core_temp_c, lim->>'core_min_c'); END IF;
  IF NEW.chill_end_at IS NOT NULL THEN
    NEW.chill_minutes := round(extract(epoch FROM (NEW.chill_end_at - NEW.chill_start_at)) / 60);
    IF NEW.chill_end_temp_c > (lim->>'chill_max_c')::numeric THEN reasons := reasons || format('Nedkylningen slutade på %s grader, gränsen är %s grader.', NEW.chill_end_temp_c, lim->>'chill_max_c'); END IF;
    IF NEW.chill_minutes > (lim->>'chill_max_minutes')::numeric THEN reasons := reasons || format('Nedkylningen tog %s minuter, gränsen är %s minuter.', NEW.chill_minutes, lim->>'chill_max_minutes'); END IF;
    NEW.chill_status := CASE WHEN NEW.chill_end_temp_c > (lim->>'chill_max_c')::numeric OR NEW.chill_minutes > (lim->>'chill_max_minutes')::numeric THEN 'avvikelse' ELSE 'godkand' END;
  ELSE NEW.chill_minutes := NULL; NEW.chill_status := NULL; END IF;
  NEW.status := CASE WHEN cardinality(reasons) > 0 THEN 'avvikelse' ELSE 'godkand' END;
  IF NEW.status = 'avvikelse' THEN
    IF NEW.cook_done_at < now() - interval '24 hours' THEN PERFORM set_config('haccp.late_entry_old', '1', true); END IF;
    SELECT name INTO pname FROM public.products WHERE id = NEW.product_id;
    INSERT INTO public.deviations (source, source_id, title, description, store_id, created_by)
    VALUES ('cook_journal', NEW.id::text, 'Kokjournal ' || coalesce(pname, '') || ', blad ' || trim(NEW.sheet_ref) || coalesce(', sats ' || nullif(trim(NEW.batch), ''), ''),
            CASE WHEN NEW.is_late THEN 'Efterregistrerad. Underlag: ' || trim(NEW.basis) || ' — ' ELSE '' END || array_to_string(reasons, ' '), NEW.store_id, NEW.measured_by)
    RETURNING id INTO dev;
    NEW.deviation_id := dev;
    PERFORM set_config('haccp.late_entry_old', '', true);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER haccp_cook_journal_evaluate BEFORE INSERT ON public.haccp_cook_journal FOR EACH ROW EXECUTE FUNCTION public.haccp_cook_journal_evaluate();

ALTER TABLE public.haccp_cook_journal ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Personal läser kokjournal" ON public.haccp_cook_journal FOR SELECT TO authenticated USING (public.is_staff() AND public.can_see_store(store_id));
CREATE POLICY "Chef för in kokjournal" ON public.haccp_cook_journal FOR INSERT TO authenticated WITH CHECK ((select public.haccp_can_late_register()) AND public.can_see_store(store_id));
GRANT SELECT, INSERT ON public.haccp_cook_journal TO authenticated;