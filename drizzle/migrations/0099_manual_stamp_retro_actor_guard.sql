CREATE FUNCTION public.manual_stamp_actor_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.source IN ('manual','correction') AND auth.uid() IS NOT NULL THEN NEW.created_by:=auth.uid(); END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.manual_stamp_actor_guard() FROM public,anon,authenticated;
CREATE TRIGGER time_entries_manual_actor BEFORE INSERT ON public.time_entries FOR EACH ROW EXECUTE FUNCTION public.manual_stamp_actor_guard();
CREATE FUNCTION public.payroll_retro_code_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.line_type='EFTERJUSTERING' AND NEW.active AND NEW.transaction_type IS DISTINCT FROM 'salary' THEN
  RAISE EXCEPTION 'Efterjustering kräver en beloppslöneart i Fortnox';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.payroll_retro_code_guard() FROM public,anon,authenticated;
CREATE TRIGGER payroll_retro_salary_code BEFORE INSERT OR UPDATE ON public.fortnox_wage_code_map FOR EACH ROW EXECUTE FUNCTION public.payroll_retro_code_guard();