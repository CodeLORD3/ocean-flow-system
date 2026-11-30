ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS haccp_signoff_required boolean NOT NULL DEFAULT false;
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS haccp_signoff_from date;
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS haccp_covers_store_ids uuid[] NOT NULL DEFAULT '{}';
CREATE TABLE IF NOT EXISTS public.haccp_day_reviews(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),store_id uuid NOT NULL REFERENCES public.stores(id),day date NOT NULL,status text NOT NULL DEFAULT 'oppen' CHECK(status IN ('oppen','signerad')),sections jsonb NOT NULL DEFAULT '{}',snapshot jsonb,signed_by_staff_id uuid REFERENCES public.staff(id),signed_by_name text,signed_by_user uuid,signed_at timestamptz,reopen_log jsonb NOT NULL DEFAULT '[]',created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(store_id,day));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.haccp_day_reviews TO authenticated;
GRANT ALL ON public.haccp_day_reviews TO service_role;
ALTER TABLE public.haccp_day_reviews ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public.haccp_history_access(user_id uuid PRIMARY KEY,note text,created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.haccp_history_access TO service_role;
ALTER TABLE public.haccp_history_access ENABLE ROW LEVEL SECURITY;
INSERT INTO public.haccp_history_access(user_id,note) VALUES('502d8f71-df1f-48b1-91cf-2f6034e36f52','HACCP historikansvarig') ON CONFLICT DO NOTHING;
UPDATE public.stores SET haccp_covers_store_ids=ARRAY['6dcb9dfe-7821-47ac-9a62-59dad8ca5293'::uuid] WHERE id='1426d0bb-dd09-46be-9d11-bc96d203eede' AND haccp_covers_store_ids IS DISTINCT FROM ARRAY['6dcb9dfe-7821-47ac-9a62-59dad8ca5293'::uuid];
CREATE TABLE IF NOT EXISTS public.cooking_records(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),lot_id uuid NOT NULL REFERENCES public.lots(id),cook_start timestamptz NOT NULL,cook_end timestamptz NOT NULL,core_temp_c numeric NOT NULL,comment text,recorded_by uuid REFERENCES public.staff(id),status text NOT NULL DEFAULT 'godkand',deviation_id uuid REFERENCES public.deviations(id),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE,DELETE ON public.cooking_records TO authenticated;
GRANT ALL ON public.cooking_records TO service_role;
ALTER TABLE public.cooking_records ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='cooking_records' AND policyname='Personal laser kokningar') THEN
CREATE POLICY "Personal laser kokningar" ON public.cooking_records FOR SELECT TO authenticated USING(public.is_staff() AND EXISTS(SELECT 1 FROM public.lots l WHERE l.id=lot_id AND public.can_see_company(l.legal_entity_id)));
CREATE POLICY "Personal registrerar kokningar" ON public.cooking_records FOR INSERT TO authenticated WITH CHECK(public.is_staff() AND EXISTS(SELECT 1 FROM public.lots l WHERE l.id=lot_id AND public.can_see_company(l.legal_entity_id)));
CREATE POLICY "Personal rattar kokningar" ON public.cooking_records FOR UPDATE TO authenticated USING(public.is_staff() AND EXISTS(SELECT 1 FROM public.lots l WHERE l.id=lot_id AND public.can_see_company(l.legal_entity_id))) WITH CHECK(public.is_staff() AND EXISTS(SELECT 1 FROM public.lots l WHERE l.id=lot_id AND public.can_see_company(l.legal_entity_id)));
CREATE POLICY "Chef raderar kokningar" ON public.cooking_records FOR DELETE TO authenticated USING(public.is_staff_manager() AND EXISTS(SELECT 1 FROM public.lots l WHERE l.id=lot_id AND public.can_see_company(l.legal_entity_id)));
END IF; END $$;
CREATE OR REPLACE FUNCTION public.evaluate_cooking_record() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE dev uuid; BEGIN
IF NEW.cook_end < NEW.cook_start THEN RAISE EXCEPTION 'Kokningens sluttid måste vara efter starttiden'; END IF;
NEW.status:=CASE WHEN NEW.core_temp_c>=70 THEN 'godkand' ELSE 'avvikelse' END;
IF NEW.status='avvikelse' AND NEW.deviation_id IS NULL THEN
INSERT INTO public.deviations(source,source_id,title,description,created_by,store_id) VALUES('cooking_record',NEW.id::text,'Kokning under 70 grader',format('Kärntemperatur %s grader. Minst 70 grader krävs.',NEW.core_temp_c),NEW.recorded_by,(SELECT sl.store_id FROM public.stock_movements sm JOIN public.storage_locations sl ON sl.id=sm.location_id WHERE sm.lot_id=NEW.lot_id ORDER BY sm.created_at LIMIT 1)) RETURNING id INTO dev;
NEW.deviation_id:=dev; END IF; NEW.updated_at:=now(); RETURN NEW; END $$;
CREATE OR REPLACE TRIGGER cooking_records_evaluate BEFORE INSERT OR UPDATE ON public.cooking_records FOR EACH ROW EXECUTE FUNCTION public.evaluate_cooking_record();
CREATE OR REPLACE FUNCTION public.haccp_can_see_history() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT auth.uid() IS NOT NULL AND EXISTS(SELECT 1 FROM public.haccp_history_access WHERE user_id=auth.uid()) $$;
CREATE OR REPLACE FUNCTION public.haccp_assert_access(_store_id uuid,_day date,_history boolean DEFAULT true) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF auth.uid() IS NULL OR NOT public.is_staff() OR NOT public.can_see_store(_store_id) OR NOT EXISTS(SELECT 1 FROM public.stores WHERE id=_store_id) THEN RAISE EXCEPTION 'Ingen behörighet för butiken'; END IF;
IF _history AND _day IS DISTINCT FROM (now() AT TIME ZONE 'Europe/Stockholm')::date AND NOT public.haccp_can_see_history() THEN RAISE EXCEPTION 'Tidigare dagar kan bara öppnas av behörig person'; END IF; END $$;
CREATE OR REPLACE FUNCTION public.haccp_day_status(_store_id uuid,_day date DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE d date:=coalesce(_day,(now() AT TIME ZONE 'Europe/Stockholm')::date); req boolean; sig boolean; BEGIN
PERFORM public.haccp_assert_access(_store_id,d,false);
SELECT haccp_signoff_required AND (haccp_signoff_from IS NULL OR d>=haccp_signoff_from) INTO req FROM public.stores WHERE id=_store_id;
SELECT EXISTS(SELECT 1 FROM public.haccp_day_reviews WHERE store_id=_store_id AND day=d AND status='signerad') INTO sig;
RETURN jsonb_build_object('required',req,'signed',sig,'klar',NOT req OR sig); END $$;
CREATE OR REPLACE FUNCTION public.haccp_day_locked_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
IF OLD.status='signerad' THEN
IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Signerad HACCP-journal är låst'; END IF;
IF NOT (NEW.status='oppen' AND public.haccp_can_see_history() AND current_setting('haccp.reopening',true)='yes') THEN RAISE EXCEPTION 'Signerad HACCP-journal är låst. Öppna dagen igen med anledning.'; END IF;
END IF;
IF TG_OP='DELETE' THEN RETURN OLD; END IF; NEW.updated_at:=now(); RETURN NEW; END $$;
CREATE OR REPLACE TRIGGER haccp_day_locked_guard BEFORE UPDATE OR DELETE ON public.haccp_day_reviews FOR EACH ROW EXECUTE FUNCTION public.haccp_day_locked_guard();
REVOKE EXECUTE ON FUNCTION public.haccp_can_see_history(),public.haccp_assert_access(uuid,date,boolean),public.haccp_day_status(uuid,date),public.haccp_day_locked_guard(),public.evaluate_cooking_record() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.haccp_can_see_history(),public.haccp_assert_access(uuid,date,boolean),public.haccp_day_status(uuid,date) TO authenticated,service_role;