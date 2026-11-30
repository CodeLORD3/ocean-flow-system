CREATE OR REPLACE FUNCTION public.haccp_store_settings_set(_store_id uuid,_required boolean,_from date,_covers uuid[]) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
PERFORM public.haccp_assert_access(_store_id,(now() AT TIME ZONE 'Europe/Stockholm')::date,false);
PERFORM public._feed_admin_check();
IF EXISTS(SELECT 1 FROM unnest(coalesce(_covers,'{}')) c WHERE c=_store_id OR NOT public.can_see_store(c) OR NOT EXISTS(SELECT 1 FROM public.stores WHERE id=c)) THEN RAISE EXCEPTION 'Ingen behörighet för en vald enhet'; END IF;
UPDATE public.stores SET haccp_signoff_required=coalesce(_required,false),haccp_signoff_from=_from,haccp_covers_store_ids=coalesce(_covers,'{}') WHERE id=_store_id;
RETURN public.haccp_day_get(_store_id); END $$;