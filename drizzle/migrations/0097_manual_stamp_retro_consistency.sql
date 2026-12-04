CREATE FUNCTION public.manual_stamp_ob_basis_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d date; a public.manual_stamp_audit; pct text; rawkey text; prior numeric; entitled boolean;
BEGIN
 IF NEW.source NOT IN ('manual','correction') THEN RETURN NEW; END IF;
 d:=coalesce(NEW.arbetsdag,public.svensk_dag(NEW.occurred_at));
 IF NEW.corrects_entry_id IS NOT NULL THEN SELECT coalesce(t.arbetsdag,public.svensk_dag(t.occurred_at)) INTO d FROM public.time_entries t WHERE t.id=NEW.corrects_entry_id; END IF;
 SELECT * INTO a FROM public.manual_stamp_audit WHERE transaction_id=txid_current() AND employee_id=NEW.employee_id AND work_day=d;
 IF NOT FOUND OR NOT a.paid_period OR cardinality(a.entry_ids)>0 THEN RETURN NEW; END IF;
 FOREACH pct IN ARRAY ARRAY['50','70','100'] LOOP
  rawkey:='ob'||pct; entitled:=coalesce((a.wage->>rawkey)::boolean,false);
  SELECT coalesce(sum((ob_diff->>pct)::numeric*60),0) INTO prior FROM public.payroll_retro_adjustments WHERE employee_id=a.employee_id AND original_period_id=a.original_period_id AND work_day=d;
  IF abs((CASE WHEN entitled THEN (a.before_work->>rawkey)::numeric ELSE 0 END)-coalesce((a.paid_basis->>rawkey)::numeric,0)-prior)>1 THEN
   RAISE EXCEPTION 'OB % %% stämmer inte med det ursprungliga löneunderlaget. Löneansvarig behöver granska skillnaden innan efterjusteringen kan beräknas.',pct;
  END IF;
 END LOOP;
 RETURN NEW;
END $$;
CREATE TRIGGER time_entries_retro_ob_guard BEFORE INSERT ON public.time_entries FOR EACH ROW EXECUTE FUNCTION public.manual_stamp_ob_basis_guard();
REVOKE ALL ON FUNCTION public.manual_stamp_ob_basis_guard() FROM public,anon,authenticated;

CREATE FUNCTION public.payroll_retro_line_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.payroll_periods;
BEGIN
 IF NEW.source_type IS DISTINCT FROM 'payroll_retro' THEN RETURN NEW; END IF;
 SELECT * INTO p FROM public.payroll_periods WHERE id=NEW.period_id;
 IF p.status NOT IN ('open','computed') OR p.exported_at IS NOT NULL OR p.locked_at IS NOT NULL OR EXISTS(
  SELECT 1 FROM public.period_locks l WHERE l.period=p.period AND l.unlocked_at IS NULL AND (l.store_id=NEW.store_id OR (l.store_id IS NULL AND l.legal_entity_id=NEW.legal_entity_id))) THEN
  RAISE EXCEPTION 'Efterjusteringen kan inte läggas i en redan granskad, exporterad eller låst period';
 END IF;
 IF EXISTS(SELECT 1 FROM public.fortnox_wage_code_map m WHERE m.legal_entity_id=NEW.legal_entity_id AND m.line_type='EFTERJUSTERING' AND m.active AND m.transaction_type<>'salary') THEN
  RAISE EXCEPTION 'Efterjustering måste kopplas till en beloppslöneart i Fortnox, inte en tid- eller frånvarokod';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER payroll_retro_safe_insert BEFORE INSERT ON public.payroll_lines FOR EACH ROW EXECUTE FUNCTION public.payroll_retro_line_guard();
REVOKE ALL ON FUNCTION public.payroll_retro_line_guard() FROM public,anon,authenticated;

CREATE OR REPLACE FUNCTION public.include_payroll_retro(_period_id uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.payroll_periods; a public.payroll_retro_adjustments; n int:=0;
BEGIN
 SELECT * INTO p FROM public.payroll_periods WHERE id=_period_id FOR UPDATE;
 IF NOT FOUND OR p.status NOT IN ('open','computed') OR p.exported_at IS NOT NULL OR p.locked_at IS NOT NULL THEN RETURN 0; END IF;
 FOR a IN SELECT r.* FROM public.payroll_retro_adjustments r JOIN public.payroll_periods op ON op.id=r.original_period_id
 WHERE r.legal_entity_id=p.legal_entity_id AND r.status='open' AND op.period<p.period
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
END $$;