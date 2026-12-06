CREATE OR REPLACE FUNCTION public.sumup_sales_today_statistics() RETURNS TABLE(store_id uuid,total_rows bigint,custom_rows bigint,unmatched_rows bigint) LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
 SELECT t.store_id,count(*),count(*) FILTER (WHERE i.sumup_item_type='CUSTOM'),count(*) FILTER (WHERE i.review_status IN ('okopplad','okand_enhet'))
 FROM public.pos_transaction_items i JOIN public.pos_transactions t ON t.id=i.transaction_id
 WHERE t.source='sumup' AND NOT t.test_mode AND i.quantity_source='sales_api'
 AND t.occurred_at >= ((now() AT TIME ZONE 'Europe/Zurich')::date::timestamp AT TIME ZONE 'Europe/Zurich')
 AND t.occurred_at < (((now() AT TIME ZONE 'Europe/Zurich')::date+1)::timestamp AT TIME ZONE 'Europe/Zurich')
 GROUP BY t.store_id
$$;
REVOKE ALL ON FUNCTION public.sumup_sales_today_statistics() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sumup_sales_today_statistics() TO authenticated,service_role;