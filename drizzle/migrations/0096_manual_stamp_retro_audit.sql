CREATE TABLE public.manual_stamp_audit (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), transaction_id bigint NOT NULL DEFAULT txid_current(),
 employee_id uuid NOT NULL, employment_id uuid, legal_entity_id text, store_id uuid, work_day date NOT NULL,
 original_period_id uuid REFERENCES public.payroll_periods(id), paid_period boolean NOT NULL DEFAULT false,
 before_entries jsonb NOT NULL DEFAULT '[]', after_entries jsonb NOT NULL DEFAULT '[]', entry_ids uuid[] NOT NULL DEFAULT '{}',
 before_work jsonb NOT NULL DEFAULT '{}', after_work jsonb NOT NULL DEFAULT '{}', paid_basis jsonb NOT NULL DEFAULT '{}',
 wage jsonb NOT NULL DEFAULT '{}', reason text, created_by uuid, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(transaction_id, employee_id, work_day)
);
GRANT SELECT ON public.manual_stamp_audit TO authenticated;
GRANT ALL ON public.manual_stamp_audit TO service_role;
ALTER TABLE public.manual_stamp_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY manual_stamp_audit_read ON public.manual_stamp_audit FOR SELECT TO authenticated USING ((select public.can_forgotten_clock_out()));
CREATE INDEX manual_stamp_audit_employee_day ON public.manual_stamp_audit(employee_id, work_day desc);
CREATE INDEX manual_stamp_audit_period ON public.manual_stamp_audit(original_period_id);
CREATE INDEX manual_stamp_audit_employment ON public.manual_stamp_audit(employment_id);
CREATE TABLE public.payroll_retro_adjustments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), audit_id uuid NOT NULL UNIQUE REFERENCES public.manual_stamp_audit(id),
 employee_id uuid NOT NULL, employment_id uuid REFERENCES public.employments(id), legal_entity_id text NOT NULL, store_id uuid,
 original_period_id uuid NOT NULL REFERENCES public.payroll_periods(id), work_day date NOT NULL, entry_ids uuid[] NOT NULL DEFAULT '{}',
 hours_before numeric NOT NULL DEFAULT 0, hours_after numeric NOT NULL DEFAULT 0, hours_diff numeric NOT NULL DEFAULT 0,
 break_before numeric NOT NULL DEFAULT 0, break_after numeric NOT NULL DEFAULT 0,
 ob_diff jsonb NOT NULL DEFAULT '{}', amount_diff numeric NOT NULL DEFAULT 0, wage_basis jsonb NOT NULL DEFAULT '{}',
 status text NOT NULL DEFAULT 'open', included_period_id uuid REFERENCES public.payroll_periods(id),
 note text NOT NULL, reason text, created_by uuid, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.payroll_retro_adjustments TO authenticated;
GRANT ALL ON public.payroll_retro_adjustments TO service_role;
ALTER TABLE public.payroll_retro_adjustments ENABLE ROW LEVEL SECURITY;
CREATE POLICY payroll_retro_read ON public.payroll_retro_adjustments FOR SELECT TO authenticated USING ((select public.can_forgotten_clock_out()));
CREATE INDEX payroll_retro_employee_day ON public.payroll_retro_adjustments(employee_id,work_day);
CREATE INDEX payroll_retro_original_period ON public.payroll_retro_adjustments(original_period_id);
CREATE INDEX payroll_retro_included_period ON public.payroll_retro_adjustments(included_period_id);
CREATE INDEX payroll_retro_employment ON public.payroll_retro_adjustments(employment_id);
CREATE INDEX payroll_retro_queue ON public.payroll_retro_adjustments(legal_entity_id,status,created_at);

CREATE FUNCTION public.manual_stamp_day(_employee uuid, _day date) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce((SELECT jsonb_build_object('minutes',total_minutes,'break',break_minutes,'ob50',ob50_minutes,'ob70',ob70_minutes,'ob100',ob100_minutes)
 FROM public.berakna_arbetstid_rad(_employee,_day,_day,false) LIMIT 1), '{"minutes":0,"break":0,"ob50":0,"ob70":0,"ob100":0}'::jsonb)
$$;
CREATE FUNCTION public.manual_stamp_entries(_employee uuid,_day date) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',t.id,'type',t.type,'at',t.occurred_at) ORDER BY t.occurred_at,t.id),'[]')
 FROM public.time_entries t WHERE t.employee_id=_employee AND coalesce(t.arbetsdag,public.svensk_dag(t.occurred_at))=_day
 AND t.correction_kind IS DISTINCT FROM 'void' AND NOT EXISTS(SELECT 1 FROM public.time_entries c WHERE c.corrects_entry_id=t.id)
$$;

CREATE FUNCTION public.manual_stamp_audit_before() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d date; a public.manual_stamp_audit; emp public.employments; p public.payroll_periods; w public.employment_wages;
 n int; paid boolean; raw jsonb; basis jsonb; prior numeric; cnt int; wage jsonb;
BEGIN
 IF NEW.source NOT IN ('manual','correction') THEN RETURN NEW; END IF;
 d:=coalesce(NEW.arbetsdag,public.svensk_dag(NEW.occurred_at));
 IF NEW.corrects_entry_id IS NOT NULL THEN SELECT coalesce(t.arbetsdag,public.svensk_dag(t.occurred_at)) INTO d FROM public.time_entries t WHERE t.id=NEW.corrects_entry_id; END IF;
 -- Cross-day replacements need two paid baselines; stop rather than silently losing a day.
 IF NEW.corrects_entry_id IS NOT NULL AND d<>public.svensk_dag(NEW.occurred_at) AND NEW.correction_kind IS DISTINCT FROM 'void' THEN
   RAISE EXCEPTION 'Rättelsen måste ligga på samma arbetsdag. Registrera ett separat pass om arbetet avser en annan dag.';
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.employee_id::text||d::text,0));
 SELECT * INTO a FROM public.manual_stamp_audit WHERE transaction_id=txid_current() AND employee_id=NEW.employee_id AND work_day=d;
 IF FOUND THEN RETURN NEW; END IF;
 SELECT count(*) INTO n FROM public.employments e WHERE e.employee_id=NEW.employee_id AND (e.start_date IS NULL OR e.start_date<=d) AND (e.end_date IS NULL OR e.end_date>=d);
 SELECT * INTO emp FROM public.employments e WHERE e.employee_id=NEW.employee_id AND (e.start_date IS NULL OR e.start_date<=d) AND (e.end_date IS NULL OR e.end_date>=d)
 ORDER BY (e.legal_entity_id=NEW.legal_entity_id) DESC NULLS LAST,e.start_date DESC NULLS LAST,e.id LIMIT 1;
 SELECT * INTO p FROM public.payroll_periods pp WHERE pp.legal_entity_id=emp.legal_entity_id AND d BETWEEN coalesce(pp.period_start,public.payroll_period_start(pp.period)) AND coalesce(pp.period_end,public.payroll_period_end(pp.period)) LIMIT 1 FOR SHARE;
 paid:=p.id IS NOT NULL AND (p.status IN ('reviewed','exported','reexported','locked','paid') OR p.locked_at IS NOT NULL OR p.exported_at IS NOT NULL OR EXISTS(SELECT 1 FROM public.period_locks l WHERE l.period=p.period AND l.unlocked_at IS NULL AND (l.legal_entity_id=p.legal_entity_id OR l.store_id=NEW.store_id)));
 IF NOT paid AND NEW.store_id IS NOT NULL AND public.period_is_locked(NEW.store_id,d) THEN RAISE EXCEPTION 'Låst period saknar ett löneunderlag att jämföra med. Efterjusteringen kan inte beräknas säkert.'; END IF;
 IF paid AND (NOT public.can_forgotten_clock_out() OR current_setting('app.manual_stamp_confirmed',true) IS DISTINCT FROM 'yes') THEN RAISE EXCEPTION 'Lönen är redan granskad, exporterad eller låst. Förhandsgranska och bekräfta efterjusteringen innan du sparar.'; END IF;
 raw:=public.manual_stamp_day(NEW.employee_id,d);
 IF paid THEN
   IF n<>1 THEN RAISE EXCEPTION 'Flera eller ingen daterad anställning finns för arbetsdagen. Löneansvarig måste fastställa rätt anställning.'; END IF;
   IF p.source='personalkollen' THEN RAISE EXCEPTION 'Perioden betalades från Personalkollen. Det ursprungliga utbetalningsunderlaget behöver läggas fram innan efterjusteringen kan beräknas.'; END IF;
   SELECT * INTO w FROM public.employment_wages ew WHERE ew.employment_id=emp.id AND ew.first_day<=d ORDER BY ew.first_day DESC LIMIT 1;
   wage:=jsonb_build_object('pay_type',coalesce(w.pay_type,emp.pay_type),'rate',CASE WHEN coalesce(w.pay_type,emp.pay_type)='monthly' THEN coalesce(w.monthly_salary,emp.monthly_salary)/165 ELSE coalesce(w.hourly_rate,emp.hourly_rate) END,'ob50',emp.ob_50 IS TRUE,'ob70',emp.ob_70 IS TRUE,'ob100',emp.ob_100 IS TRUE);
   IF coalesce((wage->>'rate')::numeric,0)<=0 THEN RAISE EXCEPTION 'Timlön saknas för arbetsdagen. Inget belopp gissas.'; END IF;
   IF wage->>'pay_type'='monthly' THEN RAISE EXCEPTION 'Månadslön: det saknas ett fryst dagligt löneunderlag. Efterjustering av timmar kan inte värderas säkert automatiskt.'; END IF;
   SELECT jsonb_build_object('minutes',coalesce(sum(quantity*60) FILTER(WHERE line_type IN ('ARB','TID')),0),
     'ob50',coalesce(sum(quantity*60) FILTER(WHERE note LIKE '%OB 50 %%' OR line_type='OB50'),0),
     'ob70',coalesce(sum(quantity*60) FILTER(WHERE note LIKE '%OB 70 %%' OR line_type='OB70'),0),
     'ob100',coalesce(sum(quantity*60) FILTER(WHERE note LIKE '%OB 100 %%' OR line_type='OB100'),0)) INTO basis
   FROM public.payroll_lines WHERE period_id=p.id AND employee_id=NEW.employee_id AND line_date=d AND source_type IS DISTINCT FROM 'payroll_retro';
   SELECT coalesce(sum(hours_diff*60),0) INTO prior FROM public.payroll_retro_adjustments WHERE employee_id=NEW.employee_id AND original_period_id=p.id AND work_day=d;
   IF abs((raw->>'minutes')::numeric-(basis->>'minutes')::numeric-prior)>1 THEN RAISE EXCEPTION 'Stämplad tid stämmer inte med det ursprungliga löneunderlaget. Skillnaden måste granskas innan en säker efterjustering kan göras.'; END IF;
   IF EXISTS(SELECT 1 FROM public.payroll_lines WHERE period_id=p.id AND employee_id=NEW.employee_id AND line_date=d AND line_type='MER') THEN RAISE EXCEPTION 'Dagen innehåller mertid. Efterjusteringen behöver granskas av löneansvarig för att inte gissa tillägget.'; END IF;
 END IF;
 INSERT INTO public.manual_stamp_audit(employee_id,employment_id,legal_entity_id,store_id,work_day,original_period_id,paid_period,before_entries,before_work,paid_basis,wage,reason,created_by)
 VALUES(NEW.employee_id,emp.id,emp.legal_entity_id,NEW.store_id,d,p.id,coalesce(paid,false),public.manual_stamp_entries(NEW.employee_id,d),raw,coalesce(basis,'{}'),coalesce(wage,'{}'),NEW.note,coalesce(NEW.created_by,auth.uid()));
 RETURN NEW;
END $$;
CREATE TRIGGER time_entries_retro_before BEFORE INSERT ON public.time_entries FOR EACH ROW EXECUTE FUNCTION public.manual_stamp_audit_before();

CREATE FUNCTION public.manual_stamp_audit_after() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d date; a public.manual_stamp_audit; afterw jsonb; delta numeric; ob jsonb; amount numeric; rate numeric; p text; name text; txt text;
BEGIN
 IF NEW.source NOT IN ('manual','correction') THEN RETURN NULL; END IF;
 d:=coalesce(NEW.arbetsdag,public.svensk_dag(NEW.occurred_at));
 IF NEW.corrects_entry_id IS NOT NULL THEN SELECT coalesce(t.arbetsdag,public.svensk_dag(t.occurred_at)) INTO d FROM public.time_entries t WHERE t.id=NEW.corrects_entry_id; END IF;
 afterw:=public.manual_stamp_day(NEW.employee_id,d);
 UPDATE public.manual_stamp_audit SET after_entries=public.manual_stamp_entries(NEW.employee_id,d), after_work=afterw,entry_ids=array_append(entry_ids,NEW.id)
 WHERE transaction_id=txid_current() AND employee_id=NEW.employee_id AND work_day=d RETURNING * INTO a;
 IF NOT a.paid_period THEN RETURN NULL; END IF;
 delta:=((afterw->>'minutes')::numeric-(a.before_work->>'minutes')::numeric)/60;
 ob:=jsonb_build_object('50',CASE WHEN (a.wage->>'ob50')::boolean THEN ((afterw->>'ob50')::numeric-(a.before_work->>'ob50')::numeric)/60 ELSE 0 END,
 '70',CASE WHEN (a.wage->>'ob70')::boolean THEN ((afterw->>'ob70')::numeric-(a.before_work->>'ob70')::numeric)/60 ELSE 0 END,
 '100',CASE WHEN (a.wage->>'ob100')::boolean THEN ((afterw->>'ob100')::numeric-(a.before_work->>'ob100')::numeric)/60 ELSE 0 END);
 rate:=(a.wage->>'rate')::numeric;
 amount:=round(rate*(delta+(ob->>'50')::numeric*0.5+(ob->>'70')::numeric*0.7+(ob->>'100')::numeric),2);
 SELECT period INTO p FROM public.payroll_periods WHERE id=a.original_period_id;
 SELECT trim(first_name||' '||last_name) INTO name FROM public.staff WHERE user_id=a.created_by LIMIT 1;
 txt:='Efterjustering från '||p||': '||to_char(d,'DD/MM YYYY')||', '||round(delta,2)::text||' h ('||amount::text||' kr) '||CASE WHEN amount>=0 THEN 'ej utbetalt' ELSE 'för mycket utbetalt' END||'. Registrerad av '||coalesce(name,'inloggad användare')||'.';
 INSERT INTO public.payroll_retro_adjustments(audit_id,employee_id,employment_id,legal_entity_id,store_id,original_period_id,work_day,entry_ids,hours_before,hours_after,hours_diff,break_before,break_after,ob_diff,amount_diff,wage_basis,note,reason,created_by)
 VALUES(a.id,a.employee_id,a.employment_id,a.legal_entity_id,a.store_id,a.original_period_id,d,a.entry_ids,(a.before_work->>'minutes')::numeric/60,(afterw->>'minutes')::numeric/60,delta,(a.before_work->>'break')::numeric,(afterw->>'break')::numeric,ob,amount,a.wage,txt,a.reason,a.created_by)
 ON CONFLICT(audit_id) DO UPDATE SET entry_ids=excluded.entry_ids,hours_after=excluded.hours_after,hours_diff=excluded.hours_diff,break_after=excluded.break_after,ob_diff=excluded.ob_diff,amount_diff=excluded.amount_diff,note=excluded.note;
 RETURN NULL;
END $$;
CREATE TRIGGER time_entries_retro_after AFTER INSERT ON public.time_entries FOR EACH ROW EXECUTE FUNCTION public.manual_stamp_audit_after();

CREATE OR REPLACE FUNCTION public.block_locked_time_entry() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.store_id IS NOT NULL AND public.period_is_locked(NEW.store_id,public.svensk_dag(NEW.occurred_at)) THEN
  IF NOT (NEW.source='correction' AND public.can_forgotten_clock_out() AND current_setting('app.manual_stamp_confirmed',true)='yes') THEN
   RAISE EXCEPTION 'Perioden är låst — förhandsgranska och bekräfta efterjusteringen';
  END IF;
 END IF;
 RETURN NEW;
END $$;

CREATE FUNCTION public.include_payroll_retro(_period_id uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.payroll_periods; a public.payroll_retro_adjustments; origin public.payroll_periods; n int:=0;
BEGIN
 SELECT * INTO p FROM public.payroll_periods WHERE id=_period_id FOR UPDATE;
 IF NOT FOUND OR p.status NOT IN ('open','computed') OR p.exported_at IS NOT NULL OR p.locked_at IS NOT NULL THEN RETURN 0; END IF;
 FOR a IN SELECT r.* FROM public.payroll_retro_adjustments r JOIN public.payroll_periods op ON op.id=r.original_period_id
 WHERE r.legal_entity_id=p.legal_entity_id AND r.status='open' AND op.period<p.period
 AND NOT EXISTS(SELECT 1 FROM public.payroll_periods earlier WHERE earlier.legal_entity_id=p.legal_entity_id AND earlier.period>op.period AND earlier.period<p.period AND earlier.status IN ('open','computed') AND earlier.exported_at IS NULL AND earlier.locked_at IS NULL) FOR UPDATE OF r LOOP
   IF abs(a.amount_diff)<0.005 AND abs(a.hours_diff)<0.000001 AND a.ob_diff='{"50":0,"70":0,"100":0}'::jsonb THEN CONTINUE; END IF;
   SELECT * INTO origin FROM public.payroll_periods WHERE id=a.original_period_id;
   INSERT INTO public.payroll_lines(period_id,legal_entity_id,store_id,employee_id,employment_id,line_type,line_date,quantity,unit_amount,source_ref,source_type,note,preliminary_cost,export_status,line_key)
   VALUES(p.id,a.legal_entity_id,a.store_id,a.employee_id,a.employment_id,'EFTERJUSTERING',coalesce(p.period_end,public.payroll_period_end(p.period)),1,a.amount_diff,a.id::text,'payroll_retro',a.note||' '||coalesce(a.reason,''),a.amount_diff,'pending','retro:'||a.id::text);
   UPDATE public.payroll_retro_adjustments SET status='included',included_period_id=p.id WHERE id=a.id;
   n:=n+1;
 END LOOP;
 RETURN n;
END $$;
CREATE FUNCTION public.payroll_retro_period_trigger() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN PERFORM public.include_payroll_retro(NEW.id); RETURN NEW; END $$;
CREATE TRIGGER payroll_retro_period_ready AFTER INSERT OR UPDATE OF status,computed_at ON public.payroll_periods FOR EACH ROW EXECUTE FUNCTION public.payroll_retro_period_trigger();
CREATE FUNCTION public.payroll_retro_line_deleted() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF OLD.source_type='payroll_retro' AND OLD.export_status IN ('pending','error') THEN UPDATE public.payroll_retro_adjustments SET status='open',included_period_id=NULL WHERE id::text=OLD.source_ref AND included_period_id=OLD.period_id; END IF;
 RETURN OLD;
END $$;
CREATE TRIGGER payroll_retro_line_requeue AFTER DELETE ON public.payroll_lines FOR EACH ROW EXECUTE FUNCTION public.payroll_retro_line_deleted();

CREATE FUNCTION public.manual_stamp_apply(_operation text,_payload jsonb,_note text) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t public.time_entries; le text; ws uuid; n int;
BEGIN
 IF NOT public.can_forgotten_clock_out() THEN RAISE EXCEPTION 'Behörighet saknas'; END IF;
 IF _operation='clock_in' THEN RETURN public.manual_clock_in((_payload->>'employee_id')::uuid,(_payload->>'store_id')::uuid,_payload->'rows',_note);
 ELSIF _operation='clock_out' THEN RETURN public.forgotten_clock_out((_payload->>'in_entry_id')::uuid,_payload->'rows',_note);
 ELSIF _operation='correct' THEN RETURN public.correct_time_entries(_payload->'changes',_note);
 ELSIF _operation='entry' THEN
  IF _payload->>'corrects_entry_id' IS NOT NULL THEN
   IF coalesce(_payload->>'correction_kind','replace')='replace' THEN RETURN public.correct_time_entries(jsonb_build_array(jsonb_build_object('entry_id',_payload->>'corrects_entry_id','occurred_at',_payload->>'occurred_at')),_note); END IF;
   SELECT * INTO t FROM public.time_entries WHERE id=(_payload->>'corrects_entry_id')::uuid;
   IF NOT FOUND THEN RAISE EXCEPTION 'Stämplingen saknas'; END IF;
   INSERT INTO public.time_entries(employee_id,store_id,legal_entity_id,work_site_id,type,occurred_at,source,corrects_entry_id,correction_kind,created_by,note)
   VALUES(t.employee_id,t.store_id,t.legal_entity_id,t.work_site_id,t.type,t.occurred_at,'correction',t.id,'void',auth.uid(),_note); RETURN 1;
  END IF;
  SELECT legal_entity_id INTO le FROM public.stores WHERE id=(_payload->>'store_id')::uuid;
  IF NOT FOUND THEN RAISE EXCEPTION 'Välj butik'; END IF;
  SELECT id INTO ws FROM public.work_sites WHERE store_id=(_payload->>'store_id')::uuid AND is_active ORDER BY sort_order NULLS LAST,created_at LIMIT 1;
  INSERT INTO public.time_entries(employee_id,store_id,legal_entity_id,work_site_id,type,occurred_at,source,created_by,note)
  VALUES((_payload->>'employee_id')::uuid,(_payload->>'store_id')::uuid,le,ws,_payload->>'type',(_payload->>'occurred_at')::timestamptz,'manual',auth.uid(),_note); RETURN 1;
 END IF;
 RAISE EXCEPTION 'Okänd registrering';
END $$;

CREATE FUNCTION public.preview_manual_stamp(_operation text,_payload jsonb,_note text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb; previous text;
BEGIN
 IF NOT public.can_forgotten_clock_out() THEN RAISE EXCEPTION 'Behörighet saknas'; END IF;
 previous:=current_setting('app.manual_stamp_confirmed',true);
 -- Every simulated row, clock sync and retro row is inside this deliberately rolled-back subtransaction.
 BEGIN
  PERFORM set_config('app.manual_stamp_confirmed','yes',true);
  PERFORM public.manual_stamp_apply(_operation,_payload,_note);
  IF EXISTS(SELECT 1 FROM public.manual_stamp_audit a WHERE a.transaction_id=txid_current() AND a.paid_period AND jsonb_array_length(a.after_entries)>0 AND a.after_entries->-1->>'type'<>'ut') THEN RAISE EXCEPTION 'En utbetald period kräver ett avslutat pass med både in- och utstämpling före efterjustering.'; END IF;
  SELECT jsonb_build_object('changes',coalesce(jsonb_agg(jsonb_build_object('employee_id',a.employee_id,'day',a.work_day,'paid',a.paid_period,'period',p.period,'before',a.before_work,'after',a.after_work,'hours_diff',r.hours_diff,'ob_diff',r.ob_diff,'amount_diff',r.amount_diff) ORDER BY a.employee_id,a.work_day),'[]')) INTO result
  FROM public.manual_stamp_audit a LEFT JOIN public.payroll_periods p ON p.id=a.original_period_id LEFT JOIN public.payroll_retro_adjustments r ON r.audit_id=a.id WHERE a.transaction_id=txid_current();
  RAISE SQLSTATE 'ZX001';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
 END;
 PERFORM set_config('app.manual_stamp_confirmed',coalesce(previous,''),true);
 RETURN result||jsonb_build_object('token',md5(coalesce(result::text,'')||_operation||_payload::text));
END $$;
CREATE FUNCTION public.save_manual_stamp(_operation text,_payload jsonb,_note text,_preview_token text DEFAULT NULL) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE preview jsonb; n int; p uuid; previous text;
BEGIN
 IF NOT public.can_forgotten_clock_out() THEN RAISE EXCEPTION 'Behörighet saknas'; END IF;
 -- Serialize previews and writes for this operator, then the day trigger serializes affected employees.
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text,42));
 preview:=public.preview_manual_stamp(_operation,_payload,_note);
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(preview->'changes') c WHERE (c->>'paid')::boolean) AND _preview_token IS DISTINCT FROM preview->>'token' THEN RAISE EXCEPTION 'Efterjusteringen måste bekräftas. Underlaget kan ha ändrats; förhandsgranska igen.'; END IF;
 previous:=current_setting('app.manual_stamp_confirmed',true);
 PERFORM set_config('app.manual_stamp_confirmed','yes',true);
 n:=public.manual_stamp_apply(_operation,_payload,_note);
 PERFORM set_config('app.manual_stamp_confirmed',coalesce(previous,''),true);
 FOR p IN SELECT id FROM public.payroll_periods WHERE status IN ('open','computed') AND legal_entity_id IN(SELECT legal_entity_id FROM public.manual_stamp_audit WHERE transaction_id=txid_current()) ORDER BY period LOOP PERFORM public.include_payroll_retro(p); END LOOP;
 RETURN n;
END $$;

-- Private helpers cannot be used to bypass confirmation or read another employee's journal.
REVOKE ALL ON FUNCTION public.manual_stamp_day(uuid,date),public.manual_stamp_entries(uuid,date),public.manual_stamp_audit_before(),public.manual_stamp_audit_after(),public.include_payroll_retro(uuid),public.payroll_retro_period_trigger(),public.payroll_retro_line_deleted(),public.manual_stamp_apply(text,jsonb,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.include_payroll_retro(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.preview_manual_stamp(text,jsonb,text),public.save_manual_stamp(text,jsonb,text,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.preview_manual_stamp(text,jsonb,text),public.save_manual_stamp(text,jsonb,text,text) TO authenticated,service_role;