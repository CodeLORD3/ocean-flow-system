CREATE OR REPLACE FUNCTION public.manual_stamp_approval_notify() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE who text;
BEGIN
 SELECT trim(first_name||' '||last_name) INTO who FROM public.employees WHERE id=NEW.employee_id;
 INSERT INTO public.notifications(user_id,portal,target_page,message,entity_type,entity_id,dedupe_key)
 SELECT ra.user_id,'wholesale','/efterjusteringar',
  'Efterstämpling att godkänna: '||coalesce(who,'okänd')||', '||to_char(NEW.work_day,'DD/MM YYYY'),
  'manual_stamp',NEW.id::text,'mstamp:'||NEW.id||':'||ra.user_id
 FROM public.retro_approvers ra
 ON CONFLICT (dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING;
 RETURN NULL;
END $$;