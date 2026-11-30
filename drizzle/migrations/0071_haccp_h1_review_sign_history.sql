CREATE OR REPLACE FUNCTION public.haccp_day_review_section(_store_id uuid,_day date,_section text,_comment text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE d date:=coalesce(_day,(now() AT TIME ZONE 'Europe/Stockholm')::date); j jsonb; s jsonb; person record; r record; BEGIN
PERFORM public.haccp_assert_access(_store_id,d); PERFORM pg_advisory_xact_lock(hashtext(_store_id::text||d::text));
INSERT INTO public.haccp_day_reviews(store_id,day) VALUES(_store_id,d) ON CONFLICT DO NOTHING;
SELECT * INTO r FROM public.haccp_day_reviews WHERE store_id=_store_id AND day=d FOR UPDATE;
IF r.status='signerad' THEN RAISE EXCEPTION 'Signerad HACCP-journal är låst'; END IF;
j:=public.haccp_day_get(_store_id,d); SELECT value INTO s FROM jsonb_array_elements(j->'sections') WHERE value->>'nyckel'=_section;
IF s IS NULL THEN RAISE EXCEPTION 'Okänt HACCP-avsnitt'; END IF;
IF NOT coalesce((s->>'reviewed')::boolean,false) AND s->>'auto_status' IN ('saknas','avvikelse') AND length(trim(coalesce(_comment,'')))<10 THEN RAISE EXCEPTION 'Skriv en kommentar på minst 10 tecken om det som saknas eller avviker'; END IF;
SELECT * INTO person FROM public.staff WHERE user_id=auth.uid() LIMIT 1;
IF person.id IS NULL OR nullif(trim(concat_ws(' ',person.first_name,person.last_name)),'') IS NULL THEN RAISE EXCEPTION 'Kontot måste vara kopplat till personal med fullständigt namn'; END IF;
UPDATE public.haccp_day_reviews SET sections=jsonb_set(sections,ARRAY[_section],jsonb_build_object('reviewed',NOT coalesce((s->>'reviewed')::boolean,false),'reviewed_by_name',trim(concat_ws(' ',person.first_name,person.last_name)),'reviewed_by_user',auth.uid(),'reviewed_at',now(),'comment',nullif(trim(_comment),''))) WHERE id=r.id;
RETURN public.haccp_day_get(_store_id,d); END $$;
CREATE OR REPLACE FUNCTION public.haccp_day_sign(_store_id uuid,_day date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE d date:=coalesce(_day,(now() AT TIME ZONE 'Europe/Stockholm')::date); j jsonb; remaining text; person record; BEGIN
PERFORM public.haccp_assert_access(_store_id,d); PERFORM pg_advisory_xact_lock(hashtext(_store_id::text||d::text));
INSERT INTO public.haccp_day_reviews(store_id,day) VALUES(_store_id,d) ON CONFLICT DO NOTHING;
PERFORM 1 FROM public.haccp_day_reviews WHERE store_id=_store_id AND day=d FOR UPDATE;
IF EXISTS(SELECT 1 FROM public.haccp_day_reviews WHERE store_id=_store_id AND day=d AND status='signerad') THEN RAISE EXCEPTION 'Dagen är redan signerad'; END IF;
j:=public.haccp_day_get(_store_id,d);
SELECT string_agg(value->>'rubrik',', ') INTO remaining FROM jsonb_array_elements(j->'sections') WHERE NOT (value->>'reviewed')::boolean;
IF remaining IS NOT NULL THEN RAISE EXCEPTION 'Gå igenom följande avsnitt före signering: %',remaining; END IF;
IF EXISTS(SELECT 1 FROM jsonb_array_elements(j->'sections') s WHERE s->>'auto_status' IN ('saknas','avvikelse') AND length(trim(coalesce(s->>'comment','')))<10) THEN RAISE EXCEPTION 'Avsnitt med saknad uppgift eller avvikelse kräver kommentar på minst 10 tecken'; END IF;
SELECT * INTO person FROM public.staff WHERE user_id=auth.uid() LIMIT 1;
IF person.id IS NULL OR nullif(trim(concat_ws(' ',person.first_name,person.last_name)),'') IS NULL THEN RAISE EXCEPTION 'Kontot måste vara kopplat till personal med fullständigt namn'; END IF;
UPDATE public.haccp_day_reviews SET status='signerad',snapshot=j||jsonb_build_object('status','signerad','signed_by_name',trim(concat_ws(' ',person.first_name,person.last_name)),'signed_at',now()),signed_by_staff_id=person.id,signed_by_name=trim(concat_ws(' ',person.first_name,person.last_name)),signed_by_user=auth.uid(),signed_at=now() WHERE store_id=_store_id AND day=d;
RETURN public.haccp_day_get(_store_id,d); END $$;
CREATE OR REPLACE FUNCTION public.haccp_day_reopen(_store_id uuid,_day date,_reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE r record; BEGIN
PERFORM public.haccp_assert_access(_store_id,_day);
IF NOT public.haccp_can_see_history() THEN RAISE EXCEPTION 'Bara historikansvarig kan öppna dagen igen'; END IF;
IF length(trim(coalesce(_reason,'')))<10 THEN RAISE EXCEPTION 'Ange en anledning på minst 10 tecken'; END IF;
PERFORM pg_advisory_xact_lock(hashtext(_store_id::text||_day::text));
SELECT * INTO r FROM public.haccp_day_reviews WHERE store_id=_store_id AND day=_day FOR UPDATE;
IF r.status IS DISTINCT FROM 'signerad' THEN RAISE EXCEPTION 'Dagen är inte signerad'; END IF;
PERFORM set_config('haccp.reopening','yes',true);
UPDATE public.haccp_day_reviews SET status='oppen',sections='{}',snapshot=NULL,signed_by_staff_id=NULL,signed_by_name=NULL,signed_by_user=NULL,signed_at=NULL,reopen_log=reopen_log||jsonb_build_array(jsonb_build_object('user_id',auth.uid(),'name',(SELECT trim(concat_ws(' ',first_name,last_name)) FROM public.staff WHERE user_id=auth.uid() LIMIT 1),'at',now(),'reason',trim(_reason),'snapshot',r.snapshot)) WHERE id=r.id;
PERFORM set_config('haccp.reopening','no',true);
RETURN public.haccp_day_get(_store_id,_day); END $$;
CREATE OR REPLACE FUNCTION public.haccp_day_history(_store_id uuid,_from date,_to date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE result jsonb; BEGIN
PERFORM public.haccp_assert_access(_store_id,_from,false);
IF NOT public.haccp_can_see_history() THEN RAISE EXCEPTION 'Historiken kan bara öppnas av behörig person'; END IF;
IF _from IS NULL OR _to IS NULL OR _to<_from OR _to-_from>366 THEN RAISE EXCEPTION 'Välj ett datumintervall på högst 366 dagar'; END IF;
SELECT coalesce(jsonb_agg(jsonb_build_object('day',d::date,'status',coalesce(r.status,'ej_paborjad'),'signed_by_name',r.signed_by_name,'signed_at',r.signed_at,'deviation_count',(SELECT count(*) FROM jsonb_array_elements(public.haccp_day_get(_store_id,d::date)->'sections') s WHERE s->>'auto_status' IN ('saknas','avvikelse'))) ORDER BY d DESC),'[]') INTO result FROM generate_series(_from::timestamp,_to::timestamp,interval '1 day') d LEFT JOIN public.haccp_day_reviews r ON r.store_id=_store_id AND r.day=d::date;
RETURN result; END $$;
CREATE OR REPLACE FUNCTION public.haccp_store_settings_set(_store_id uuid,_required boolean,_from date,_covers uuid[]) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
PERFORM public.haccp_assert_access(_store_id,(now() AT TIME ZONE 'Europe/Stockholm')::date,false);
IF NOT (public.is_platform_admin(auth.uid()) OR public.is_staff_manager()) THEN RAISE EXCEPTION 'Endast administratör kan ändra HACCP-inställningar'; END IF;
IF EXISTS(SELECT 1 FROM unnest(coalesce(_covers,'{}')) c WHERE c=_store_id OR NOT public.can_see_store(c) OR NOT EXISTS(SELECT 1 FROM public.stores WHERE id=c)) THEN RAISE EXCEPTION 'Ingen behörighet för en vald enhet'; END IF;
UPDATE public.stores SET haccp_signoff_required=coalesce(_required,false),haccp_signoff_from=_from,haccp_covers_store_ids=coalesce(_covers,'{}') WHERE id=_store_id;
RETURN public.haccp_day_get(_store_id); END $$;
REVOKE EXECUTE ON FUNCTION public.haccp_day_review_section(uuid,date,text,text),public.haccp_day_sign(uuid,date),public.haccp_day_reopen(uuid,date,text),public.haccp_day_history(uuid,date,date),public.haccp_store_settings_set(uuid,boolean,date,uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.haccp_day_review_section(uuid,date,text,text),public.haccp_day_sign(uuid,date),public.haccp_day_reopen(uuid,date,text),public.haccp_day_history(uuid,date,date),public.haccp_store_settings_set(uuid,boolean,date,uuid[]) TO authenticated,service_role;