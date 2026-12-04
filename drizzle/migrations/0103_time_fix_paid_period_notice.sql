CREATE OR REPLACE FUNCTION public.manual_stamp_day_view(_employee uuid,_day date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb; period_info jsonb;
BEGIN
 IF NOT public.can_forgotten_clock_out() THEN RAISE EXCEPTION 'Behörighet saknas'; END IF;
 SELECT jsonb_build_object('entries',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.occurred_at,t.id) FROM public.time_entries t WHERE t.employee_id=_employee AND coalesce(t.arbetsdag,public.svensk_dag(t.occurred_at))=_day AND t.correction_kind IS DISTINCT FROM 'void' AND NOT EXISTS(SELECT 1 FROM public.time_entries c WHERE c.corrects_entry_id=t.id)),'[]'::jsonb),'shifts',coalesce((SELECT jsonb_agg(to_jsonb(s) ORDER BY s.start_time,s.id) FROM public.shifts s WHERE s.employee_id=_employee AND s.date=_day AND s.published_at IS NOT NULL),'[]'::jsonb),'work',public.manual_stamp_day(_employee,_day)) INTO result;
 SELECT jsonb_build_object('period',pp.period,'paid',pp.status IN ('reviewed','exported','reexported','locked','paid') OR pp.locked_at IS NOT NULL OR pp.exported_at IS NOT NULL OR EXISTS(SELECT 1 FROM public.period_locks l WHERE l.period=pp.period AND l.unlocked_at IS NULL AND (l.legal_entity_id=pp.legal_entity_id OR l.store_id=e.store_id))) INTO period_info
 FROM public.employments e JOIN public.payroll_periods pp ON pp.legal_entity_id=e.legal_entity_id
 WHERE e.employee_id=_employee AND (e.start_date IS NULL OR e.start_date<=_day) AND (e.end_date IS NULL OR e.end_date>=_day) AND _day BETWEEN coalesce(pp.period_start,public.payroll_period_start(pp.period)) AND coalesce(pp.period_end,public.payroll_period_end(pp.period))
 ORDER BY e.start_date DESC NULLS LAST,e.id,pp.id LIMIT 1;
 RETURN result||jsonb_build_object('payroll',period_info);
END $$;