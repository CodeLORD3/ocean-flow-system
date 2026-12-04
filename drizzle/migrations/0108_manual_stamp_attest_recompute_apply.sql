ALTER TABLE public.manual_stamp_audit ADD COLUMN IF NOT EXISTS attest_update jsonb;

-- One-time, unguessable request ids let payroll-compute verify the caller without a shared secret in SQL.
CREATE TABLE public.manual_stamp_payroll_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), legal_entity_id text NOT NULL, period text NOT NULL,
 audit_id uuid REFERENCES public.manual_stamp_audit(id), created_at timestamptz NOT NULL DEFAULT now(), used_at timestamptz, result jsonb
);
GRANT ALL ON public.manual_stamp_payroll_requests TO service_role;
ALTER TABLE public.manual_stamp_payroll_requests ENABLE ROW LEVEL SECURITY;
CREATE INDEX manual_stamp_payroll_requests_audit ON public.manual_stamp_payroll_requests(audit_id);

CREATE OR REPLACE FUNCTION public.manual_stamp_payroll_refresh(_legal_entity text,_day date,_audit uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.payroll_periods; rid uuid;
BEGIN
 SELECT * INTO p FROM public.payroll_periods pp WHERE pp.legal_entity_id=_legal_entity
  AND _day BETWEEN coalesce(pp.period_start,public.payroll_period_start(pp.period)) AND coalesce(pp.period_end,public.payroll_period_end(pp.period)) LIMIT 1;
 IF NOT FOUND THEN RETURN jsonb_build_object('payroll','ej beräknad ännu'); END IF;
 IF p.status NOT IN ('open','computed') OR p.exported_at IS NOT NULL OR p.locked_at IS NOT NULL
  OR EXISTS(SELECT 1 FROM public.payroll_lines l WHERE l.period_id=p.id AND l.export_status='sent') THEN
  RETURN jsonb_build_object('payroll','perioden är inte öppen','period',p.period);
 END IF;
 INSERT INTO public.manual_stamp_payroll_requests(legal_entity_id,period,audit_id) VALUES(_legal_entity,p.period,_audit) RETURNING id INTO rid;
 PERFORM net.http_post(
  url:='https://tzcvoqnrhjtrxlzhhdmu.supabase.co/functions/v1/payroll-compute',
  headers:='{"Content-Type":"application/json","apikey":"sb_publishable_q-ChFMYFZdH4lg1yjgr27A_-YX-3I79"}'::jsonb,
  body:=jsonb_build_object('manual_stamp_request',rid));
 RETURN jsonb_build_object('payroll','omräkning startad','period',p.period,'request_id',rid);
END $$;

CREATE OR REPLACE FUNCTION public.manual_stamp_attest_day(_audit_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.manual_stamp_audit; today date:=(now() AT TIME ZONE 'Europe/Stockholm')::date; ents jsonb; w_in timestamptz; w_out timestamptz;
 mins int; prim public.attestations; st uuid; le text; sh uuid; res jsonb; before_min int; note text;
BEGIN
 SELECT * INTO a FROM public.manual_stamp_audit WHERE id=_audit_id;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF a.work_day>=today THEN res:=jsonb_build_object('status','skipped','reason','Dagens pass attesteras av nattkörningen');
 ELSIF a.paid_period THEN res:=jsonb_build_object('status','skipped','reason','Utbetald period: efterjusteringen på nästa lön gäller','minutes',(public.manual_stamp_day(a.employee_id,a.work_day)->>'minutes')::int);
 ELSIF public.employee_is_self(a.employee_id) THEN res:=jsonb_build_object('status','skipped','reason','Egen tid attesteras av chef');
 ELSE
  ents:=public.manual_stamp_entries(a.employee_id,a.work_day);
  IF jsonb_array_length(ents)=0 OR ents->-1->>'type'<>'ut' THEN
   res:=jsonb_build_object('status','skipped','reason','Passet pågår – attesteras när utstämpling finns');
  ELSE
   SELECT min((e->>'at')::timestamptz) FILTER(WHERE e->>'type'='in'),max((e->>'at')::timestamptz) FILTER(WHERE e->>'type'='ut') INTO w_in,w_out FROM jsonb_array_elements(ents) e;
   mins:=(public.manual_stamp_day(a.employee_id,a.work_day)->>'minutes')::int;
   note:=coalesce(nullif(trim(a.reason),''),'Rättad tid');
   SELECT * INTO prim FROM public.attestations WHERE employee_id=a.employee_id AND date=a.work_day
    ORDER BY (shift_id IS NOT NULL) DESC,(status='approved') DESC,approved_minutes DESC NULLS LAST,id LIMIT 1 FOR UPDATE;
   IF NOT FOUND THEN
    SELECT t.store_id,t.legal_entity_id INTO st,le FROM public.time_entries t WHERE t.id=((ents->-1)->>'id')::uuid;
    st:=coalesce(a.store_id,st); le:=coalesce(le,a.legal_entity_id);
    SELECT s.id INTO sh FROM public.shifts s WHERE s.employee_id=a.employee_id AND s.date=a.work_day AND s.status='published' ORDER BY (s.store_id=st) DESC,s.start_time LIMIT 1;
    IF sh IS NOT NULL THEN SELECT store_id INTO st FROM public.shifts WHERE id=sh; END IF;
    INSERT INTO public.attestations(store_id,legal_entity_id,date,employee_id,shift_id,computed,deviation_type,status)
    VALUES(st,le,a.work_day,a.employee_id,sh,'{}'::jsonb,'none','flagged') RETURNING * INTO prim;
   END IF;
   before_min:=prim.approved_minutes;
   UPDATE public.attestations SET
    computed=jsonb_build_object('model','manuell_rattning','clocked_minutes',mins,'eff_in',w_in,'eff_out',w_out,'audit_id',a.id,'previous',prim.computed-'previous'),
    status='approved',basis='justerad',approved_minutes=mins,payroll_in=w_in,payroll_out=w_out,part_decisions='{}'::jsonb,
    decided_by=a.created_by,decided_at=now()
   WHERE id=prim.id;
   -- Other rows the same day must never pay the same hours a second time.
   UPDATE public.attestations SET
    computed=jsonb_build_object('model','manuell_rattning','clocked_minutes',0,'audit_id',a.id,'replaced_by',prim.id,'previous',computed-'previous'),
    status='approved',basis='justerad',approved_minutes=0,payroll_in=NULL,payroll_out=NULL,part_decisions='{}'::jsonb,decided_by=a.created_by,decided_at=now()
   WHERE employee_id=a.employee_id AND date=a.work_day AND id<>prim.id;
   INSERT INTO public.attestation_journal(attestation_id,action,basis,minutes_before,minutes_after,note,actor_id)
   VALUES(prim.id,'efterstampling','justerad',before_min,mins,'Godkänd via Registrera efterstämplingar: '||note,a.created_by);
   res:=jsonb_build_object('status','approved','attestation_id',prim.id,'minutes_before',before_min,'minutes_after',mins,'note',note)
     ||public.manual_stamp_payroll_refresh(coalesce(a.legal_entity_id,le),a.work_day,a.id);
  END IF;
 END IF;
 UPDATE public.manual_stamp_audit SET attest_update=res||jsonb_build_object('at',now()) WHERE id=a.id;
 RETURN res;
END $$;

CREATE OR REPLACE FUNCTION public.manual_stamp_attest_trigger() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN PERFORM public.manual_stamp_attest_day(NEW.id); RETURN NULL; END $$;
-- Deferred: runs once per person and day at commit, after every row of the save exists.
CREATE CONSTRAINT TRIGGER manual_stamp_attest_recompute AFTER INSERT ON public.manual_stamp_audit DEFERRABLE INITIALLY DEFERRED
 FOR EACH ROW EXECUTE FUNCTION public.manual_stamp_attest_trigger();

REVOKE ALL ON FUNCTION public.manual_stamp_payroll_refresh(text,date,uuid),public.manual_stamp_attest_day(uuid),public.manual_stamp_attest_trigger() FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.manual_stamp_attest_day(uuid) TO service_role;