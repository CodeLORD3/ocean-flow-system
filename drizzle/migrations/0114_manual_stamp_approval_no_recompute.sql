DROP TRIGGER IF EXISTS manual_stamp_attest_recompute ON public.manual_stamp_audit;
COMMENT ON FUNCTION public.manual_stamp_attest_day(uuid) IS 'DEPRECATED: Caisas ändringar räknar inte om attest automatiskt längre';

ALTER TABLE public.manual_stamp_audit ADD COLUMN approval_status text, ADD COLUMN decided_by uuid, ADD COLUMN decided_at timestamptz, ADD COLUMN decision_comment text, ADD COLUMN email_sent_at timestamptz;
ALTER TABLE public.manual_stamp_audit ALTER COLUMN approval_status SET DEFAULT 'pending';
COMMENT ON COLUMN public.manual_stamp_audit.approval_status IS 'pending | approved | rejected. NULL = före godkännandeflödet. Beslut registreras bara; räknar aldrig om något.';
CREATE INDEX manual_stamp_audit_approval ON public.manual_stamp_audit(approval_status, created_at DESC);

DROP POLICY manual_stamp_audit_read ON public.manual_stamp_audit;
CREATE POLICY manual_stamp_audit_read ON public.manual_stamp_audit FOR SELECT TO authenticated USING ((select public.can_forgotten_clock_out()) OR (select public.is_retro_approver()));

DROP TRIGGER IF EXISTS payroll_retro_notify ON public.payroll_retro_adjustments;
COMMENT ON FUNCTION public.payroll_retro_notify() IS 'DEPRECATED: ersatt av manual_stamp_approval_notify';

CREATE FUNCTION public.manual_stamp_approval_notify() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE who text;
BEGIN
 SELECT trim(first_name||' '||last_name) INTO who FROM public.employees WHERE id=NEW.employee_id;
 INSERT INTO public.notifications(user_id,portal,target_page,message,entity_type,entity_id,dedupe_key)
 SELECT ra.user_id,'wholesale','/efterjusteringar',
  'Efterstämpling att godkänna: '||coalesce(who,'okänd')||', '||to_char(NEW.work_day,'DD/MM YYYY'),
  'manual_stamp',NEW.id::text,'mstamp:'||NEW.id||':'||ra.user_id
 FROM public.retro_approvers ra
 ON CONFLICT (dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING;
 PERFORM net.http_post(
  url:='https://tzcvoqnrhjtrxlzhhdmu.supabase.co/functions/v1/retro-notify',
  headers:='{"Content-Type":"application/json","apikey":"sb_publishable_q-ChFMYFZdH4lg1yjgr27A_-YX-3I79"}'::jsonb,
  body:=jsonb_build_object('audit_id',NEW.id));
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.manual_stamp_approval_notify() FROM public, anon, authenticated;
-- Deferred so the notice sees the finished day (after entries, retro row).
CREATE CONSTRAINT TRIGGER manual_stamp_approval_notify AFTER INSERT ON public.manual_stamp_audit DEFERRABLE INITIALLY DEFERRED
 FOR EACH ROW WHEN (NEW.approval_status='pending') EXECUTE FUNCTION public.manual_stamp_approval_notify();

CREATE FUNCTION public.decide_manual_stamp(_audit_id uuid, _decision text, _comment text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.manual_stamp_audit; c text:=nullif(btrim(coalesce(_comment,'')),''); who text; rid uuid;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Inloggning krävs'; END IF;
 IF NOT public.is_retro_approver() THEN RAISE EXCEPTION 'Behörighet saknas för att godkänna efterjusteringar'; END IF;
 IF _decision NOT IN ('approved','rejected') THEN RAISE EXCEPTION 'Ogiltigt beslut'; END IF;
 SELECT * INTO a FROM public.manual_stamp_audit WHERE id=_audit_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Ändringen finns inte'; END IF;
 IF a.approval_status IS DISTINCT FROM 'pending' THEN RAISE EXCEPTION 'Ändringen är redan beslutad'; END IF;
 IF _decision='rejected' AND (c IS NULL OR length(c)<3) THEN RAISE EXCEPTION 'Skriv en kommentar till avslaget'; END IF;
 -- Paid period: the retro decision is the only effect (included in next pay when approved).
 SELECT id INTO rid FROM public.payroll_retro_adjustments WHERE audit_id=a.id AND status='pending_attest';
 IF rid IS NOT NULL THEN PERFORM public.decide_payroll_retro(rid,CASE WHEN _decision='approved' THEN 'attested' ELSE 'rejected' END,c); END IF;
 UPDATE public.manual_stamp_audit SET approval_status=_decision,decided_by=auth.uid(),decided_at=now(),decision_comment=c WHERE id=a.id;
 SELECT name INTO who FROM public.retro_approvers WHERE user_id=auth.uid();
 UPDATE public.notifications SET is_read=true,
  message=message||' – '||CASE WHEN _decision='approved' THEN 'godkänd' ELSE 'avslagen' END||' av '||coalesce(who,'godkännare')
 WHERE entity_type='manual_stamp' AND entity_id=a.id::text;
 RETURN jsonb_build_object('status',_decision,'decided_by',who);
END $$;
REVOKE ALL ON FUNCTION public.decide_manual_stamp(uuid,text,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.decide_manual_stamp(uuid,text,text) TO authenticated, service_role;