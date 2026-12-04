CREATE TABLE public.retro_approvers (
 user_id uuid PRIMARY KEY, name text NOT NULL, added_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.retro_approvers TO authenticated;
GRANT ALL ON public.retro_approvers TO service_role;
ALTER TABLE public.retro_approvers ENABLE ROW LEVEL SECURITY;
CREATE POLICY retro_approvers_self ON public.retro_approvers FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
INSERT INTO public.retro_approvers(user_id,name) VALUES
 ('d6283246-763f-436f-b393-1b919a264503','Caisa Carning'),
 ('e3a4c63f-bd28-4eeb-802b-3f2af401cc78','Fredric Lindqvist'),
 ('502d8f71-df1f-48b1-91cf-2f6034e36f52','Baldvin Ahlander');

ALTER TABLE public.payroll_retro_adjustments ADD COLUMN email_sent_at timestamptz;

CREATE FUNCTION public.is_retro_approver() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.retro_approvers WHERE user_id=auth.uid())
$$;
REVOKE ALL ON FUNCTION public.is_retro_approver() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_retro_approver() TO authenticated, service_role;

-- Only the approver allowlist may see and decide retro adjustments.
CREATE OR REPLACE FUNCTION public.can_attest_retro(_store uuid, _le text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.is_retro_approver()
$$;

CREATE FUNCTION public.payroll_retro_notify() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE who text; per text;
BEGIN
 SELECT trim(first_name||' '||last_name) INTO who FROM public.employees WHERE id=NEW.employee_id;
 SELECT period INTO per FROM public.payroll_periods WHERE id=NEW.original_period_id;
 INSERT INTO public.notifications(user_id,portal,target_page,message,entity_type,entity_id,dedupe_key)
 SELECT ra.user_id,'wholesale','/efterjusteringar',
  'Efterjustering att godkänna: '||coalesce(who,'okänd')||', '||to_char(NEW.work_day,'DD/MM YYYY')||' (lön '||coalesce(per,'?')||')',
  'payroll_retro',NEW.id::text,'retro:'||NEW.id||':'||ra.user_id
 FROM public.retro_approvers ra
 ON CONFLICT (dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING;
 -- Sent after commit; the function rereads the row and sends once (email_sent_at).
 PERFORM net.http_post(
  url:='https://tzcvoqnrhjtrxlzhhdmu.supabase.co/functions/v1/retro-notify',
  headers:='{"Content-Type":"application/json","apikey":"sb_publishable_q-ChFMYFZdH4lg1yjgr27A_-YX-3I79"}'::jsonb,
  body:=jsonb_build_object('id',NEW.id));
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.payroll_retro_notify() FROM public, anon, authenticated;
CREATE TRIGGER payroll_retro_notify AFTER INSERT ON public.payroll_retro_adjustments FOR EACH ROW EXECUTE FUNCTION public.payroll_retro_notify();

CREATE OR REPLACE FUNCTION public.decide_payroll_retro(_id uuid, _decision text, _comment text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.payroll_retro_adjustments; c text:=nullif(btrim(coalesce(_comment,'')),''); n int:=0; pid uuid; who text;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Inloggning krävs'; END IF;
 IF NOT public.is_retro_approver() THEN RAISE EXCEPTION 'Behörighet saknas för att godkänna efterjusteringar'; END IF;
 IF _decision NOT IN ('attested','rejected') THEN RAISE EXCEPTION 'Ogiltigt beslut'; END IF;
 SELECT * INTO r FROM public.payroll_retro_adjustments WHERE id=_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Efterjusteringen finns inte'; END IF;
 IF r.status<>'pending_attest' THEN RAISE EXCEPTION 'Efterjusteringen är redan beslutad'; END IF;
 IF _decision='rejected' AND (c IS NULL OR length(c)<3) THEN RAISE EXCEPTION 'Skriv en kommentar till avslaget'; END IF;
 UPDATE public.payroll_retro_adjustments SET status=_decision,decided_by=auth.uid(),decided_at=now(),decision_comment=c WHERE id=_id;
 INSERT INTO public.payroll_retro_decisions(adjustment_id,decision,comment,decided_by) VALUES(_id,_decision,c,auth.uid());
 SELECT name INTO who FROM public.retro_approvers WHERE user_id=auth.uid();
 UPDATE public.notifications SET is_read=true,
  message=message||' – '||CASE WHEN _decision='attested' THEN 'godkänd' ELSE 'avslagen' END||' av '||coalesce(who,'godkännare')
 WHERE entity_type='payroll_retro' AND entity_id=_id::text;
 IF _decision='attested' THEN
  FOR pid IN SELECT id FROM public.payroll_periods WHERE legal_entity_id=r.legal_entity_id AND status IN ('open','computed') ORDER BY period LOOP
   n:=n+public.include_payroll_retro(pid);
  END LOOP;
 END IF;
 RETURN jsonb_build_object('status',(SELECT status FROM public.payroll_retro_adjustments WHERE id=_id),'included',n,'decided_by',who);
END $$;