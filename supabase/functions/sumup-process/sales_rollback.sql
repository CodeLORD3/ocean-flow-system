BEGIN;
DO $$
DECLARE merchant text; payload jsonb; sku text; product uuid; eid uuid; result jsonb; tx uuid; qty numeric; n integer;
BEGIN
 SELECT e.merchant_code,e.payload INTO merchant,payload FROM public.sumup_events e WHERE e.event_type='SALE' AND e.status='bearbetad' ORDER BY e.id LIMIT 1;
 SELECT p.sku,p.id INTO sku,product FROM public.pos_transaction_items i JOIN public.products p ON p.id=i.product_id WHERE i.quantity_source='sales_api' AND i.movement_id IS NOT NULL LIMIT 1;
 IF merchant IS NULL OR sku IS NULL THEN RAISE EXCEPTION 'Verkligt Sales-underlag saknas'; END IF;
 payload:=jsonb_set(payload,'{id}','"S2-rollback-sale"');
 payload:=jsonb_set(payload,'{closed_at}','"2026-12-02T12:00:00Z"');
 payload:=jsonb_set(payload,'{items}',jsonb_build_array(jsonb_build_object('type','CATALOG','name','S2 test','quantity',724,'unit_of_measure',jsonb_build_object('unit_id','weight.gram'),'references',jsonb_build_object('sku',lower(sku)),'price',jsonb_build_object('unit_amount',7900,'total_gross_amount_final',5720,'taxes_final',jsonb_build_array(jsonb_build_object('percentage',2600))))));
 INSERT INTO public.sumup_events(merchant_code,external_id,event_type,payload,status,test_mode,occurred_at) VALUES(merchant,'S2-rollback-sale','SALE',payload,'koad',false,'2026-12-02T12:00:00Z') RETURNING id INTO eid;
 result:=public.sumup_process_sale(eid);
 IF result->>'status' IS DISTINCT FROM 'bearbetad' THEN RAISE EXCEPTION 'Sale failed: %',result; END IF;
 tx:=(result->>'transaction_id')::uuid;
 SELECT quantity INTO qty FROM public.pos_transaction_items WHERE transaction_id=tx;
 IF qty IS DISTINCT FROM 0.724 THEN RAISE EXCEPTION 'Gram conversion %',qty; END IF;
 SELECT -sum(m.quantity_kg) INTO qty FROM public.stock_movements m JOIN public.pos_transaction_items i ON i.id=m.reference_id WHERE i.transaction_id=tx;
 IF qty IS DISTINCT FROM 0.724 THEN RAISE EXCEPTION 'Movement quantity %',qty; END IF;
 result:=public.sumup_process_sale(eid);
 IF result->>'status' IS DISTINCT FROM 'duplikat' THEN RAISE EXCEPTION 'Idempotence failed'; END IF;
 SELECT count(*) INTO n FROM public.pos_transactions WHERE source='sumup' AND external_id='S2-rollback-sale';
 IF n<>1 THEN RAISE EXCEPTION 'Duplicate transactions %',n; END IF;
 -- An unknown weight unit is retained for review, with no stock movement.
 payload:=jsonb_set(payload,'{items,0,unit_of_measure,unit_id}','"weight.pound"');
 INSERT INTO public.sumup_events(merchant_code,external_id,event_type,payload,status,test_mode,occurred_at) VALUES(merchant,'S2-rollback-unknown','SALE',payload,'koad',false,'2026-12-02T12:00:00Z') RETURNING id INTO eid;
 result:=public.sumup_process_sale(eid);
 IF result->>'status' IS DISTINCT FROM 'bearbetad' OR (result->>'movements')::int IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'Unknown unit moved stock %',result; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.pos_transaction_items WHERE transaction_id=(result->>'transaction_id')::uuid AND review_status='okand_enhet') THEN RAISE EXCEPTION 'Unknown unit not flagged'; END IF;
 -- CUSTOM never matches even if the SKU exists.
 payload:=jsonb_set(payload,'{items,0,type}','"CUSTOM"');
 INSERT INTO public.sumup_events(merchant_code,external_id,event_type,payload,status,test_mode,occurred_at) VALUES(merchant,'S2-rollback-custom','SALE',payload,'koad',false,'2026-12-02T12:00:00Z') RETURNING id INTO eid;
 result:=public.sumup_process_sale(eid);
 IF (result->>'movements')::int IS DISTINCT FROM 0 OR NOT EXISTS(SELECT 1 FROM public.pos_transaction_items WHERE transaction_id=(result->>'transaction_id')::uuid AND product_id IS NULL AND review_status='okopplad') THEN RAISE EXCEPTION 'CUSTOM matched or moved'; END IF;
 -- A negative sale adds stock instead of withdrawing it.
 payload:=jsonb_set(payload,'{items,0,type}','"CATALOG"'); payload:=jsonb_set(payload,'{items,0,unit_of_measure,unit_id}','"weight.gram"'); payload:=jsonb_set(payload,'{price,gross_amount}','-5720'); payload:=jsonb_set(payload,'{items,0,price,total_gross_amount_final}','-5720');
 INSERT INTO public.sumup_events(merchant_code,external_id,event_type,payload,status,test_mode,occurred_at) VALUES(merchant,'S2-rollback-return','SALE',payload,'koad',false,'2026-12-02T12:00:00Z') RETURNING id INTO eid;
 result:=public.sumup_process_sale(eid); tx:=(result->>'transaction_id')::uuid;
 SELECT sum(m.quantity_kg) INTO qty FROM public.stock_movements m JOIN public.pos_transaction_items i ON i.id=m.reference_id WHERE i.transaction_id=tx;
 IF qty IS DISTINCT FROM 0.724 THEN RAISE EXCEPTION 'Return sign %',qty; END IF;
 -- Invalid second item must roll back the first item, receipt and stock.
 payload:=jsonb_set(payload,'{items}',(payload->'items')||jsonb_build_array(jsonb_build_object('type','CATALOG','name','Bad','quantity','not-a-number')));
 INSERT INTO public.sumup_events(merchant_code,external_id,event_type,payload,status,test_mode,occurred_at) VALUES(merchant,'S2-rollback-error','SALE',payload,'koad',false,'2026-12-02T12:00:00Z') RETURNING id INTO eid;
 FOR n IN 1..6 LOOP result:=public.sumup_process_sale(eid); END LOOP;
 IF result->>'status' IS DISTINCT FROM 'fel' OR EXISTS(SELECT 1 FROM public.pos_transactions WHERE source='sumup' AND external_id='S2-rollback-error') THEN RAISE EXCEPTION 'Partial sale persisted'; END IF;
 IF (SELECT attempts FROM public.sumup_events WHERE id=eid) IS DISTINCT FROM 5 THEN RAISE EXCEPTION 'Retry cap failed'; END IF;
END $$;
ROLLBACK;

BEGIN;
DO $$
DECLARE merchant text; payload jsonb; sku text; product uuid; eid uuid; result jsonb; ref text:='urn:sumup:S2-rollback-catalog';
BEGIN
 SELECT e.merchant_code,e.payload INTO merchant,payload FROM public.sumup_events e WHERE e.event_type='SALE' AND e.status='bearbetad' ORDER BY e.id LIMIT 1;
 SELECT p.sku,p.id INTO sku,product FROM public.pos_transaction_items i JOIN public.products p ON p.id=i.product_id WHERE i.quantity_source='sales_api' AND i.movement_id IS NOT NULL LIMIT 1;
 payload:=jsonb_set(payload,'{closed_at}','"2026-12-02T12:00:00Z"');
 payload:=jsonb_set(payload,'{items}',jsonb_build_array(jsonb_build_object('type','CATALOG','name','S2-no-stock','quantity',1,'references',jsonb_build_object('sku',sku,'catalog_reference',ref),'price',jsonb_build_object('unit_amount',100,'total_gross_amount_final',100))));
 INSERT INTO public.sumup_product_map(merchant_code,external_name,catalog_reference,not_stocked) VALUES(merchant,'S2-no-stock',ref,true);
 INSERT INTO public.sumup_events(merchant_code,external_id,event_type,payload,status,test_mode,occurred_at) VALUES(merchant,'S2-rollback-not-stocked','SALE',payload,'koad',false,'2026-12-02T12:00:00Z') RETURNING id INTO eid;
 result:=public.sumup_process_sale(eid);
 IF result->>'status' IS DISTINCT FROM 'bearbetad' OR (result->>'movements')::int IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'not_stocked SKU moved: %',result; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.pos_transaction_items WHERE transaction_id=(result->>'transaction_id')::uuid AND review_status='not_stocked' AND product_id=product) THEN RAISE EXCEPTION 'not_stocked review absent'; END IF;
 UPDATE public.sumup_product_map SET product_id=product,not_stocked=false WHERE merchant_code=merchant AND catalog_reference=ref;
 payload:=jsonb_set(payload,'{items,0,references,sku}','"S2-nonexistent-sku"');
 INSERT INTO public.sumup_events(merchant_code,external_id,event_type,payload,status,test_mode,occurred_at) VALUES(merchant,'S2-rollback-catalog','SALE',payload,'koad',true,'2026-12-02T12:00:00Z') RETURNING id INTO eid;
 result:=public.sumup_process_sale(eid);
 IF NOT EXISTS(SELECT 1 FROM public.pos_transaction_items WHERE transaction_id=(result->>'transaction_id')::uuid AND product_id=product AND matched_by='catalog_reference') THEN RAISE EXCEPTION 'catalog mapping failed: %',result; END IF;
 payload:=jsonb_set(payload,'{items,0,references}','{}');
 INSERT INTO public.sumup_events(merchant_code,external_id,event_type,payload,status,test_mode,occurred_at) VALUES(merchant,'S2-rollback-name','SALE',payload,'koad',true,'2026-12-02T12:00:00Z') RETURNING id INTO eid;
 result:=public.sumup_process_sale(eid);
 IF NOT EXISTS(SELECT 1 FROM public.pos_transaction_items WHERE transaction_id=(result->>'transaction_id')::uuid AND product_id=product AND matched_by='mappning') THEN RAISE EXCEPTION 'name mapping failed: %',result; END IF;
END $$;
ROLLBACK;
