CREATE FUNCTION public.sumup_s3_status() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT (has_role(auth.uid(),'admin') OR is_platform_admin(auth.uid()) OR has_role(auth.uid(),'region_admin')) THEN RETURN '[]'::jsonb; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('merchant_code',m.merchant_code,'label',coalesce(m.label,s.name),'currency',m.currency,
 'has_price_list',EXISTS(SELECT 1 FROM pos_price_lists l JOIN pos_price_list_items i ON i.price_list_id=l.id WHERE l.is_active AND l.country_code=s.country AND i.price_inc_vat>1 AND (i.valid_from AT TIME ZONE m.timezone)::date<=(now() AT TIME ZONE m.timezone)::date),
 'price_count',(SELECT count(*) FROM pos_transaction_items i JOIN pos_transactions t ON t.id=i.transaction_id JOIN sumup_events e ON e.transaction_id=t.id AND e.event_type='SALE' WHERE e.merchant_code=m.merchant_code AND NOT t.test_mode AND NOT t.sumup_chargeback AND i.price_deviation_ore IS NOT NULL AND (t.occurred_at AT TIME ZONE m.timezone)::date=(now() AT TIME ZONE m.timezone)::date),
 'price_minor',(SELECT coalesce(sum(i.price_deviation_ore),0) FROM pos_transaction_items i JOIN pos_transactions t ON t.id=i.transaction_id JOIN sumup_events e ON e.transaction_id=t.id AND e.event_type='SALE' WHERE e.merchant_code=m.merchant_code AND NOT t.test_mode AND NOT t.sumup_chargeback AND i.price_deviation_ore IS NOT NULL AND (t.occurred_at AT TIME ZONE m.timezone)::date=(now() AT TIME ZONE m.timezone)::date),
 'chargebacks',coalesce((SELECT jsonb_agg(jsonb_build_object('id',t.id,'external_receipt_no',t.external_receipt_no,'occurred_at',t.occurred_at,'total_ore',t.total_ore) ORDER BY t.occurred_at DESC) FROM pos_transactions t JOIN sumup_events e ON e.transaction_id=t.id AND e.event_type='SALE' WHERE e.merchant_code=m.merchant_code AND t.sumup_chargeback AND NOT t.test_mode AND t.occurred_at>=now()-interval '30 days'),'[]'::jsonb),
 'refunds',coalesce((SELECT jsonb_agg(jsonb_build_object('id',t.id,'external_receipt_no',t.external_receipt_no,'occurred_at',t.occurred_at,'total_ore',t.total_ore) ORDER BY t.occurred_at DESC) FROM pos_transactions t WHERE t.store_id=m.store_id AND t.legal_entity_id=m.legal_entity_id AND t.source='sumup' AND t.total_ore<0 AND t.reversed_transaction_id IS NULL AND NOT t.test_mode AND t.occurred_at>=now()-interval '30 days'),'[]'::jsonb)) ORDER BY m.merchant_code) FROM sumup_merchants m JOIN stores s ON s.id=m.store_id WHERE can_see_company(m.legal_entity_id) AND can_see_store(m.store_id)),'[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.sumup_s3_status() FROM public,anon; GRANT EXECUTE ON FUNCTION public.sumup_s3_status() TO authenticated,service_role;
DO $$ DECLARE d text; old text; BEGIN
 SELECT pg_get_functiondef('public.sumup_process_sale(uuid)'::regprocedure) INTO d;
 old:='sum(abs(sm.quantity_kg)) as available';
 IF position(old IN d)=0 THEN RAISE EXCEPTION 'Return capacity marker missing'; END IF;
 d:=replace(d,old,'greatest(0,sum(abs(sm.quantity_kg))-coalesce((SELECT sum(rm.quantity_kg) FROM stock_movements rm JOIN pos_transaction_items ri ON ri.id=rm.reference_id JOIN pos_transactions rt ON rt.id=ri.transaction_id WHERE rm.reference_type=''pos_transaction_item'' AND rm.quantity_kg>0 AND rm.lot_id=sm.lot_id AND ri.product_id=p.id AND rt.reversed_transaction_id=(SELECT reversed_transaction_id FROM pos_transactions WHERE id=tx)),0)) as available');
 EXECUTE d;
END $$;
CREATE FUNCTION public.sumup_chargeback_refresh() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE d date; BEGIN
 IF NEW.source='sumup' AND NEW.sumup_chargeback IS DISTINCT FROM OLD.sumup_chargeback THEN
 d:=(NEW.occurred_at AT TIME ZONE coalesce((SELECT weather_timezone FROM stores WHERE id=NEW.store_id),'Europe/Stockholm'))::date;
 IF EXISTS(SELECT 1 FROM daily_reports WHERE store_id=NEW.store_id AND report_date=d) THEN PERFORM daily_report_fill_pos(NEW.store_id,d); END IF;
 END IF; RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.sumup_chargeback_refresh() FROM public,anon,authenticated;
CREATE TRIGGER sumup_chargeback_refresh AFTER UPDATE OF sumup_chargeback ON public.pos_transactions FOR EACH ROW EXECUTE FUNCTION public.sumup_chargeback_refresh();