ALTER TABLE public.payroll_retro_adjustments ADD COLUMN decided_by uuid, ADD COLUMN decided_at timestamptz, ADD COLUMN decision_comment text;
ALTER TABLE public.payroll_retro_adjustments ALTER COLUMN status SET DEFAULT 'pending_attest';
UPDATE public.payroll_retro_adjustments SET status='pending_attest' WHERE status='open';
COMMENT ON COLUMN public.payroll_retro_adjustments.status IS 'pending_attest -> attested -> included (nästa öppna period) | rejected. Bara attested tas med i lön.';

CREATE TABLE public.payroll_retro_decisions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 adjustment_id uuid NOT NULL REFERENCES public.payroll_retro_adjustments(id),
 decision text NOT NULL CHECK (decision IN ('attested','rejected')),
 comment text, decided_by uuid NOT NULL, decided_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.payroll_retro_decisions TO authenticated;
GRANT ALL ON public.payroll_retro_decisions TO service_role;
ALTER TABLE public.payroll_retro_decisions ENABLE ROW LEVEL SECURITY;
CREATE INDEX payroll_retro_decisions_adj ON public.payroll_retro_decisions(adjustment_id);

CREATE FUNCTION public.can_attest_retro(_store uuid, _le text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND (public.can_forgotten_clock_out() OR public.can_manage_schedule(_store,_le)
  OR public.has_role(auth.uid(),'admin') OR public.is_platform_admin(auth.uid()))
$$;
REVOKE ALL ON FUNCTION public.can_attest_retro(uuid,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_attest_retro(uuid,text) TO authenticated, service_role;

DROP POLICY payroll_retro_read ON public.payroll_retro_adjustments;
CREATE POLICY payroll_retro_read ON public.payroll_retro_adjustments FOR SELECT TO authenticated USING ((select public.can_attest_retro(store_id, legal_entity_id)));
CREATE POLICY payroll_retro_decisions_read ON public.payroll_retro_decisions FOR SELECT TO authenticated USING (EXISTS(SELECT 1 FROM public.payroll_retro_adjustments r WHERE r.id=adjustment_id));

-- New rows always wait for attest; decided rows can never change value afterwards.
CREATE FUNCTION public.payroll_retro_status_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='INSERT' THEN NEW.status:='pending_attest'; NEW.included_period_id:=NULL; NEW.decided_by:=NULL; NEW.decided_at:=NULL; NEW.decision_comment:=NULL; RETURN NEW; END IF;
 IF OLD.status<>'pending_attest' AND (NEW.amount_diff,NEW.hours_diff,NEW.ob_diff) IS DISTINCT FROM (OLD.amount_diff,OLD.hours_diff,OLD.ob_diff) THEN
  RAISE EXCEPTION 'Efterjusteringen är redan beslutad och kan inte ändras';
 END IF;
 IF NEW.status='included' AND OLD.status NOT IN ('attested','included') THEN RAISE EXCEPTION 'Efterjusteringen måste attesteras innan den tas med i lönen'; END IF;
 IF OLD.status='rejected' AND NEW.status<>'rejected' THEN RAISE EXCEPTION 'Avslagen efterjustering kan inte tas med i lönen'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER payroll_retro_status_guard BEFORE INSERT OR UPDATE ON public.payroll_retro_adjustments FOR EACH ROW EXECUTE FUNCTION public.payroll_retro_status_guard();
REVOKE ALL ON FUNCTION public.payroll_retro_status_guard() FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.include_payroll_retro(_period_id uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $function$
DECLARE p public.payroll_periods; a public.payroll_retro_adjustments; n int:=0;
BEGIN
 SELECT * INTO p FROM public.payroll_periods WHERE id=_period_id FOR UPDATE;
 IF NOT FOUND OR p.status NOT IN ('open','computed') OR p.exported_at IS NOT NULL OR p.locked_at IS NOT NULL THEN RETURN 0; END IF;
 FOR a IN SELECT r.* FROM public.payroll_retro_adjustments r JOIN public.payroll_periods op ON op.id=r.original_period_id
 WHERE r.legal_entity_id=p.legal_entity_id AND r.status='attested' AND op.period<p.period
 AND NOT EXISTS(SELECT 1 FROM public.payroll_lines pl WHERE pl.line_key='retro:'||r.id::text)
 AND NOT EXISTS(SELECT 1 FROM public.period_locks l WHERE l.period=p.period AND l.unlocked_at IS NULL AND (l.store_id=r.store_id OR (l.store_id IS NULL AND l.legal_entity_id=p.legal_entity_id)))
 AND NOT EXISTS(SELECT 1 FROM public.payroll_periods earlier WHERE earlier.legal_entity_id=p.legal_entity_id AND earlier.period>op.period AND earlier.period<p.period AND earlier.status IN ('open','computed') AND earlier.exported_at IS NULL AND earlier.locked_at IS NULL
  AND NOT EXISTS(SELECT 1 FROM public.period_locks el WHERE el.period=earlier.period AND el.unlocked_at IS NULL AND (el.store_id=r.store_id OR (el.store_id IS NULL AND el.legal_entity_id=earlier.legal_entity_id)))) FOR UPDATE OF r LOOP
   IF abs(a.amount_diff)<0.005 AND abs(a.hours_diff)<0.000001 AND a.ob_diff='{"50":0,"70":0,"100":0}'::jsonb THEN CONTINUE; END IF;
   INSERT INTO public.payroll_lines(period_id,legal_entity_id,store_id,employee_id,employment_id,line_type,line_date,quantity,unit_amount,source_ref,source_type,note,preliminary_cost,export_status,line_key)
   VALUES(p.id,a.legal_entity_id,a.store_id,a.employee_id,a.employment_id,'EFTERJUSTERING',coalesce(p.period_end,public.payroll_period_end(p.period)),1,a.amount_diff,a.id::text,'payroll_retro',a.note||' '||coalesce(a.reason,''),a.amount_diff,'pending','retro:'||a.id::text);
   UPDATE public.payroll_retro_adjustments SET status='included',included_period_id=p.id WHERE id=a.id;
   n:=n+1;
 END LOOP;
 RETURN n;
END $function$;

CREATE OR REPLACE FUNCTION public.payroll_retro_line_deleted() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $function$
BEGIN
 IF OLD.source_type='payroll_retro' AND OLD.export_status IN ('pending','error') THEN UPDATE public.payroll_retro_adjustments SET status='attested',included_period_id=NULL WHERE id::text=OLD.source_ref AND included_period_id=OLD.period_id AND status='included'; END IF;
 RETURN OLD;
END $function$;

CREATE FUNCTION public.decide_payroll_retro(_id uuid, _decision text, _comment text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.payroll_retro_adjustments; c text:=nullif(btrim(coalesce(_comment,'')),''); n int:=0; pid uuid;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Inloggning krävs'; END IF;
 IF _decision NOT IN ('attested','rejected') THEN RAISE EXCEPTION 'Ogiltigt beslut'; END IF;
 SELECT * INTO r FROM public.payroll_retro_adjustments WHERE id=_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Efterjusteringen finns inte'; END IF;
 IF NOT public.can_attest_retro(r.store_id,r.legal_entity_id) THEN RAISE EXCEPTION 'Behörighet saknas för att attestera efterjusteringen'; END IF;
 IF r.status<>'pending_attest' THEN RAISE EXCEPTION 'Efterjusteringen är redan beslutad'; END IF;
 IF _decision='rejected' AND (c IS NULL OR length(c)<3) THEN RAISE EXCEPTION 'Skriv en kommentar till avslaget'; END IF;
 UPDATE public.payroll_retro_adjustments SET status=_decision,decided_by=auth.uid(),decided_at=now(),decision_comment=c WHERE id=_id;
 INSERT INTO public.payroll_retro_decisions(adjustment_id,decision,comment,decided_by) VALUES(_id,_decision,c,auth.uid());
 IF _decision='attested' THEN
  FOR pid IN SELECT id FROM public.payroll_periods WHERE legal_entity_id=r.legal_entity_id AND status IN ('open','computed') ORDER BY period LOOP
   n:=n+public.include_payroll_retro(pid);
  END LOOP;
 END IF;
 RETURN jsonb_build_object('status',(SELECT status FROM public.payroll_retro_adjustments WHERE id=_id),'included',n);
END $$;
REVOKE ALL ON FUNCTION public.decide_payroll_retro(uuid,text,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.decide_payroll_retro(uuid,text,text) TO authenticated, service_role;