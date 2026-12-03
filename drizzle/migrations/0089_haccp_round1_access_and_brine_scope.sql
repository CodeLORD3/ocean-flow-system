CREATE OR REPLACE FUNCTION public.haccp_dispatch_breach(_chill numeric,_frozen numeric) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO public AS $$ SELECT coalesce(_chill>4,false) OR coalesce(_frozen>-18,false) $$;
CREATE OR REPLACE FUNCTION public.haccp_week_check_missing(_day date,_approved_count integer) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO public AS $$ SELECT _approved_count=0 AND extract(isodow from _day)>=6 $$;
REVOKE EXECUTE ON FUNCTION public.haccp_dispatch_breach(numeric,numeric),public.haccp_week_check_missing(date,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.haccp_dispatch_breach(numeric,numeric),public.haccp_week_check_missing(date,integer) TO authenticated,service_role;
DO $patch$
DECLARE f text;
BEGIN
f:=pg_get_functiondef('public.haccp_week_get(uuid,date)'::regprocedure);
f:=replace(f,'IF NOT (public.haccp_week_can_sign(_store_id) OR public.haccp_can_see_history()) THEN RAISE EXCEPTION ''Veckogenomgången kan bara öppnas av HACCP-ansvarig, ersättare eller behörig person''; END IF;','IF NOT (public.haccp_week_can_sign(_store_id) OR public.haccp_can_see_history()) AND _week_start < (today-(extract(isodow from today)::int-1)) THEN RAISE EXCEPTION ''Äldre veckor kräver historikbehörighet''; END IF;');
EXECUTE f;
f:=pg_get_functiondef('public.haccp_day_build(uuid,date)'::regprocedure);
f:=replace(f,'IF n=0 AND extract(isodow from d)>=6 THEN','IF public.haccp_week_check_missing(d,n) THEN');
EXECUTE f;
f:=pg_get_functiondef('public.order_dispatch_temp_register(text,uuid,numeric,numeric)'::regprocedure);
f:=replace(f,'bad:=_chill>4 OR (_frozen IS NOT NULL AND _frozen>-18);','bad:=public.haccp_dispatch_breach(_chill,_frozen);');
EXECUTE f;
f:=pg_get_functiondef('public.evaluate_cooking_record()'::regprocedure);
f:=replace(f,'pmax numeric; brine_bad boolean;','pmax numeric; brine_bad boolean; brine_store uuid;');
f:=replace(f,'SELECT haccp_brine_ph_min,haccp_brine_ph_max INTO pmin,pmax FROM public.stores WHERE id=st_id;', 'brine_store:=coalesce((SELECT store_id FROM public.stock_transformations WHERE target_lot_id=NEW.lot_id ORDER BY performed_at DESC LIMIT 1),st_id); SELECT id INTO brine_store FROM public.stores WHERE id=brine_store OR brine_store=ANY(coalesce(haccp_covers_store_ids,''{}''::uuid[])) ORDER BY cardinality(coalesce(haccp_covers_store_ids,''{}''::uuid[])) DESC LIMIT 1; brine_store:=coalesce(brine_store,st_id); SELECT haccp_brine_ph_min,haccp_brine_ph_max INTO pmin,pmax FROM public.stores WHERE id=brine_store;');
f:=replace(f,'NEW.recorded_by,st_id) RETURNING id INTO dev;'||chr(10)||'NEW.brine_deviation_id', 'NEW.recorded_by,brine_store) RETURNING id INTO dev;'||chr(10)||'NEW.brine_deviation_id');
EXECUTE f;
END $patch$;
CREATE OR REPLACE FUNCTION public.haccp_instrument_create(_store_id uuid,_name text,_placement text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public AS $$
DECLARE result uuid;
BEGIN
PERFORM public.haccp_assert_access(_store_id,(now() AT TIME ZONE 'Europe/Stockholm')::date,false);
IF nullif(trim(_name),'') IS NULL THEN RAISE EXCEPTION 'Ange termometerns namn eller nummer'; END IF;
INSERT INTO public.instruments(name,placement,store_id,instrument_type,active) VALUES(trim(_name),nullif(trim(_placement),''),_store_id,'termometer',true) RETURNING id INTO result;
RETURN result;
END $$;
REVOKE EXECUTE ON FUNCTION public.haccp_instrument_create(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.haccp_instrument_create(uuid,text,text) TO authenticated,service_role;