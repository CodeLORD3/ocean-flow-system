CREATE FUNCTION public.payroll_retro_preserve_line() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF OLD.source_type='payroll_retro' THEN RETURN NULL; END IF;
 RETURN OLD;
END $$;
REVOKE ALL ON FUNCTION public.payroll_retro_preserve_line() FROM public,anon,authenticated;
CREATE TRIGGER payroll_retro_preserve_recompute BEFORE DELETE ON public.payroll_lines FOR EACH ROW EXECUTE FUNCTION public.payroll_retro_preserve_line();