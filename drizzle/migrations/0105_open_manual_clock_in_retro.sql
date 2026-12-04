CREATE FUNCTION public.manual_stamp_pending_open(_employee uuid,_day date) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT a.id FROM public.manual_stamp_audit a
 JOIN public.time_entries i ON i.employee_id=a.employee_id AND i.type='in'
 AND coalesce(i.arbetsdag,public.svensk_dag(i.occurred_at))=a.work_day
 AND i.source IN ('manual','correction') AND i.correction_kind IS DISTINCT FROM 'void'
 AND NOT EXISTS(SELECT 1 FROM public.time_entries c WHERE c.corrects_entry_id=i.id)
 WHERE a.employee_id=_employee AND a.work_day=_day AND a.paid_period
 AND EXISTS(SELECT 1 FROM jsonb_array_elements(a.after_entries) e WHERE e->>'id'=i.id::text)
 AND a.after_entries->-1->>'type'<>'ut'
 AND NOT EXISTS(SELECT 1 FROM public.payroll_retro_adjustments r WHERE r.audit_id=a.id)
 AND NOT EXISTS(SELECT 1 FROM public.time_entries t WHERE t.employee_id=i.employee_id AND t.type IN ('in','ut') AND t.occurred_at>i.occurred_at AND t.correction_kind IS DISTINCT FROM 'void' AND NOT EXISTS(SELECT 1 FROM public.time_entries c WHERE c.corrects_entry_id=t.id))
 ORDER BY a.created_at DESC,a.id LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.manual_stamp_pending_open(uuid,date) FROM public,anon,authenticated;
DO $$
DECLARE def text; updated text;
BEGIN
 def:=pg_get_functiondef('public.preview_manual_stamp(text,jsonb,text)'::regprocedure);
 updated:=regexp_replace(def,E'  IF EXISTS\\(SELECT 1 FROM public.manual_stamp_audit a WHERE a.transaction_id=txid_current\\(\\) AND a.paid_period AND jsonb_array_length\\(a.after_entries\\)>0 AND a.after_entries->-1->>\'type\'<>\'ut\'\\) THEN RAISE EXCEPTION [^;]+; END IF;\\n','');
 IF updated=def THEN RAISE EXCEPTION 'Expected paid open-day preview guard missing'; END IF;
 EXECUTE updated;
 def:=pg_get_functiondef('public.manual_stamp_audit_before()'::regprocedure);
 updated:=replace(def,'cnt int; wage jsonb;','cnt int; wage jsonb; pending public.manual_stamp_audit; clock_close boolean:=false;');
 updated:=replace(updated,' IF NEW.source NOT IN (''manual'',''correction'') THEN RETURN NEW; END IF;',E' IF NEW.source=\'clock\' AND NEW.type=\'ut\' THEN\n  SELECT * INTO pending FROM public.manual_stamp_audit WHERE id=public.manual_stamp_pending_open(NEW.employee_id,coalesce(NEW.arbetsdag,public.svensk_dag(NEW.occurred_at)));\n  clock_close:=FOUND;\n END IF;\n IF NEW.source NOT IN (\'manual\',\'correction\') AND NOT clock_close THEN RETURN NEW; END IF;');
 updated:=replace(updated,'IF paid AND (NOT public.can_forgotten_clock_out()', 'IF paid AND NOT clock_close AND (NOT public.can_forgotten_clock_out()');
 updated:=replace(updated,'NEW.note,coalesce(NEW.created_by,auth.uid())','CASE WHEN clock_close THEN pending.reason ELSE NEW.note END,CASE WHEN clock_close THEN pending.created_by ELSE coalesce(NEW.created_by,auth.uid()) END');
 IF updated=def THEN RAISE EXCEPTION 'Expected manual audit before body missing'; END IF;
 EXECUTE updated;
 def:=pg_get_functiondef('public.manual_stamp_audit_after()'::regprocedure);
 updated:=replace(def,' IF NEW.source NOT IN (''manual'',''correction'') THEN RETURN NULL; END IF;',E' IF NEW.source NOT IN (\'manual\',\'correction\') AND NOT (NEW.source=\'clock\' AND NEW.type=\'ut\' AND EXISTS(SELECT 1 FROM public.manual_stamp_audit WHERE transaction_id=txid_current() AND employee_id=NEW.employee_id AND work_day=coalesce(NEW.arbetsdag,public.svensk_dag(NEW.occurred_at)) AND paid_period)) THEN RETURN NULL; END IF;');
 updated:=replace(updated,' IF NOT a.paid_period THEN RETURN NULL; END IF;',E' IF NOT a.paid_period OR (jsonb_array_length(a.after_entries)>0 AND a.after_entries->-1->>\'type\'<>\'ut\') THEN RETURN NULL; END IF;');
 updated:=replace(updated,' RETURN NULL;'||chr(10)||'END',E' IF NEW.source=\'clock\' THEN\n  PERFORM public.include_payroll_retro(pp.id) FROM public.payroll_periods pp WHERE pp.legal_entity_id=a.legal_entity_id AND pp.status IN (\'open\',\'computed\') ORDER BY pp.period;\n END IF;\n RETURN NULL;\nEND');
 IF updated=def THEN RAISE EXCEPTION 'Expected manual audit after body missing'; END IF;
 EXECUTE updated;
 def:=pg_get_functiondef('public.manual_stamp_ob_basis_guard()'::regprocedure);
 updated:=replace(def,' IF NEW.source NOT IN (''manual'',''correction'') THEN RETURN NEW; END IF;', ' IF NEW.source NOT IN (''manual'',''correction'') AND NOT (NEW.source=''clock'' AND NEW.type=''ut'') THEN RETURN NEW; END IF;');
 EXECUTE updated;
 def:=pg_get_functiondef('public.block_locked_time_entry()'::regprocedure);
 updated:=replace(def,'NEW.source=''correction'' AND public.can_forgotten_clock_out()', 'NEW.source IN (''manual'',''correction'') AND public.can_forgotten_clock_out()');
 updated:=replace(updated,'IF NOT (', 'IF NOT (NEW.source=''clock'' AND NEW.type=''ut'' AND public.manual_stamp_pending_open(NEW.employee_id,public.svensk_dag(NEW.occurred_at)) IS NOT NULL) AND NOT (');
 EXECUTE updated;
END $$;