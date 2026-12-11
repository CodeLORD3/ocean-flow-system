CREATE OR REPLACE FUNCTION public.staff_ensure_employee()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_match uuid; v_n int;
BEGIN
  IF EXISTS (SELECT 1 FROM public.employees WHERE staff_id = NEW.id) THEN RETURN NEW; END IF;
  -- Koppla till befintlig anställd med samma mejl i stället för att skapa dubblett.
  IF NULLIF(trim(NEW.email),'') IS NOT NULL THEN
    SELECT count(*), min(id::text)::uuid INTO v_n, v_match FROM public.employees
     WHERE staff_id IS NULL AND lower(trim(email)) = lower(trim(NEW.email));
    IF v_n = 1 THEN
      UPDATE public.employees SET staff_id = NEW.id WHERE id = v_match;
      RETURN NEW;
    END IF;
  END IF;
  INSERT INTO public.employees (first_name, last_name, email, staff_id)
  VALUES (COALESCE(NEW.first_name,''), COALESCE(NEW.last_name,''), NEW.email, NEW.id);
  RETURN NEW;
END $function$;