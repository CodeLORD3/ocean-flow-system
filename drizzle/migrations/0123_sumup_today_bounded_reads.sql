CREATE OR REPLACE FUNCTION public.sumup_sales_today_statistics() RETURNS TABLE(store_id uuid,total_rows bigint,custom_rows bigint,unmatched_rows bigint) LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
WITH days AS MATERIALIZED (
 SELECT id, ((now() AT TIME ZONE coalesce(weather_timezone,'Europe/Stockholm'))::date::timestamp AT TIME ZONE coalesce(weather_timezone,'Europe/Stockholm')) AS starts,
 (((now() AT TIME ZONE coalesce(weather_timezone,'Europe/Stockholm'))::date+1)::timestamp AT TIME ZONE coalesce(weather_timezone,'Europe/Stockholm')) AS ends FROM stores
), today AS MATERIALIZED (
 SELECT t.id,t.store_id FROM days b JOIN pos_transactions t ON t.store_id=b.id AND t.occurred_at>=b.starts AND t.occurred_at<b.ends WHERE t.source='sumup' AND NOT t.test_mode
)
SELECT t.store_id,count(*),count(*) FILTER (WHERE i.sumup_item_type='CUSTOM'),count(*) FILTER (WHERE i.review_status IN ('okopplad','okand_enhet','moms_saknas','lager_saknas')) FROM today t JOIN pos_transaction_items i ON i.transaction_id=t.id WHERE i.quantity_source='sales_api' GROUP BY t.store_id
$$;