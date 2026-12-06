-- Privileged execution only. All writes are undone by the deliberate inner exception.
-- Concrete assertions; no real return, price publication or persistent stock change.
DO $$
DECLARE original uuid := 'f938c7d3-bc43-43b4-ac00-697f1f8dbf39';
 source_event uuid := 'c28030fa-06e1-4daf-a5f9-0330bbfca950';
 event_id uuid:=gen_random_uuid(); cb_event uuid:=gen_random_uuid(); price_event uuid:=gen_random_uuid();
 s jsonb; item jsonb; result jsonb; tx uuid; before_sales numeric; lot uuid:='f88dbf02-1717-4c22-a260-8a9ed4b86034';
BEGIN
 BEGIN
  IF sumup_price_deviates(10100,10000) THEN RAISE EXCEPTION 'Exactly one percent / 100 minor must not flag'; END IF;
  IF NOT sumup_price_deviates(10101,10000) THEN RAISE EXCEPTION 'Over one percent must flag'; END IF;
  IF NOT sumup_price_deviates(50101,50000) THEN RAISE EXCEPTION 'Over 100 minor must flag even below one percent'; END IF;
  IF sumup_payment_reference('urn:sumup:charge:TAAA7TBK6AN;1')<>'TAAA7TBK6AN' THEN RAISE EXCEPTION 'Payment reference normalization failed'; END IF;
  SELECT payload INTO s FROM sumup_events WHERE id=source_event;
  item:=s->'items'->0;
  -- Real original rows have no lot: simulate lot-backed evidence with a new movement,
  -- never edit an existing movement. The simulation itself is also rolled back.
  INSERT INTO stock_movements(product_id,location_id,lot_id,movement_type,quantity_kg,quantity_pieces,reference_type,reference_id,note)
   VALUES('525f3bfa-4704-4826-bd9f-ce91cf0996cd','ef3ef551-3103-4969-8910-5465ef4f4744',lot,'forsaljning',-3,-3,'pos_transaction_item','e74ff6f2-e765-4ab5-8273-317910f215ba','S3 rollback simulated lot evidence');
  s:=jsonb_set(s,'{price,gross_amount}','-2750');
  item:=jsonb_set(item,'{price,total_gross_amount_final}','-2750');
  s:=s||jsonb_build_object('id','S3-return-'||event_id,'closed_at','2026-12-06T12:00:00Z','items',jsonb_build_array(item), 'payments',jsonb_build_array(jsonb_build_object('method','card','type','unreferenced_refund','reference','urn:sumup:charge:TAAA7TBK6AN;1','amount',2750,'status','SUCCESSFUL')));
  INSERT INTO sumup_events(id,merchant_code,external_id,event_type,payload,status,test_mode,occurred_at) VALUES(event_id,'MCNGCU6L','S3-return-'||event_id,'SALE',s,'koad',false,'2026-12-06T12:00:00Z');
  result:=sumup_process_sale(event_id); IF result->>'status'<>'bearbetad' THEN RAISE EXCEPTION 'Return failed: %',result; END IF;
  tx:=(result->>'transaction_id')::uuid;
  IF NOT EXISTS(SELECT 1 FROM pos_transactions WHERE id=tx AND reversed_transaction_id=original AND total_ore=-2750) THEN RAISE EXCEPTION 'Return original reference missing'; END IF;
  IF NOT EXISTS(SELECT 1 FROM stock_movements sm JOIN pos_transaction_items i ON i.id=sm.reference_id WHERE i.transaction_id=tx AND sm.lot_id=lot AND sm.quantity_kg=3) THEN RAISE EXCEPTION 'Return lot movement missing'; END IF;
  IF sumup_process_refund('MCNGCU6L',jsonb_build_object('transaction_code','TAAA7TBK6AN','transaction_type','REFUND','amount',27.5,'currency','CHF','timestamp','2026-12-06T13:00:00Z'))->>'status'<>'duplikat' THEN RAISE EXCEPTION 'REFUND double-counted the negative sale'; END IF;
  result:=sumup_process_refund('MCNGCU6L',jsonb_build_object('transaction_code','S3-refund-rollback','transaction_type','REFUND','amount',25,'currency','CHF','timestamp','2026-12-06T13:00:00Z'));
  IF result->>'status'<>'bearbetad' THEN RAISE EXCEPTION 'REFUND not created'; END IF;
  IF NOT EXISTS(SELECT 1 FROM pos_transactions WHERE id=(result->>'transaction_id')::uuid AND external_id='refund:S3-refund-rollback' AND total_ore=-2500 AND refund_source='transactions_event') THEN RAISE EXCEPTION 'REFUND fields wrong'; END IF;
  IF sumup_process_refund('MCNGCU6L',jsonb_build_object('transaction_code','S3-refund-rollback','transaction_type','REFUND','amount',25,'currency','CHF','timestamp','2026-12-06T13:00:00Z'))->>'status'<>'duplikat' THEN RAISE EXCEPTION 'REFUND duplicate'; END IF;
  SELECT payload INTO s FROM sumup_events WHERE id=source_event;
  s:=s||jsonb_build_object('id','S3-chargeback-'||cb_event,'closed_at','2026-12-06T14:00:00Z','_sumup_chargeback',true);
  before_sales:=(pos_day_summary('93adfded-5d68-41e3-9b00-c3b3db4f5ee4','2026-12-06')->>'gross_sales')::numeric;
  INSERT INTO sumup_events(id,merchant_code,external_id,event_type,payload,status,test_mode,occurred_at) VALUES(cb_event,'MCNGCU6L','S3-chargeback-'||cb_event,'SALE',s,'koad',false,'2026-12-06T14:00:00Z');
  result:=sumup_process_sale(cb_event); IF result->>'status'<>'bearbetad' THEN RAISE EXCEPTION 'Chargeback failed: %',result; END IF;
  IF EXISTS(SELECT 1 FROM stock_movements sm JOIN pos_transaction_items i ON i.id=sm.reference_id WHERE i.transaction_id=(result->>'transaction_id')::uuid) THEN RAISE EXCEPTION 'Chargeback moved stock'; END IF;
  IF (pos_day_summary('93adfded-5d68-41e3-9b00-c3b3db4f5ee4','2026-12-06')->>'gross_sales')::numeric<>before_sales OR (pos_day_summary('93adfded-5d68-41e3-9b00-c3b3db4f5ee4','2026-12-06')->>'pos_chargebacks_minor')::integer<>2750 THEN RAISE EXCEPTION 'Chargeback report wrong'; END IF;
  PERFORM set_config('request.jwt.claim.sub','79c35526-0499-46c7-ba7f-a5e3edea3e4c',true);
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(sumup_s3_status()) m,jsonb_array_elements(m->'chargebacks') c WHERE c->>'id'=result->>'transaction_id') THEN RAISE EXCEPTION 'Chargeback not in status list'; END IF;
  SELECT payload INTO s FROM sumup_events WHERE id=source_event;
  s:=s||jsonb_build_object('id','S3-price-'||price_event,'closed_at','2026-12-06T15:00:00Z','tax_mode','GROSS','currency',jsonb_build_object('code','SEK','scale',2),'price',jsonb_build_object('gross_amount',35000),'payments','[]'::jsonb,'items',jsonb_build_array(jsonb_build_object('type','CATALOG','name','Laxpaté','quantity',1,'references',jsonb_build_object('sku','DE-001'),'unit_of_measure',jsonb_build_object('unit_id','weight.kilogram'),'price',jsonb_build_object('unit_amount',35000,'total_gross_amount_final',35000,'taxes_final',jsonb_build_array(jsonb_build_object('percentage',6000))))));
  INSERT INTO sumup_events(id,merchant_code,external_id,event_type,payload,status,test_mode,occurred_at) VALUES(price_event,'MV3QH48B','S3-price-'||price_event,'SALE',s,'koad',true,'2026-12-06T15:00:00Z');
  result:=sumup_process_sale(price_event); IF result->>'status'<>'bearbetad' THEN RAISE EXCEPTION 'Price processing failed: %',result; END IF;
  IF NOT EXISTS(SELECT 1 FROM pos_transaction_items WHERE transaction_id=(result->>'transaction_id')::uuid AND list_price_ore=38077 AND price_deviation_ore=-3077 AND review_status='prisavvikelse') THEN RAISE EXCEPTION 'Price deviation missing'; END IF;
  s:=jsonb_set(s,'{items,0,price,unit_amount}','38077'); s:=s||jsonb_build_object('id','S3-at-list-'||price_event);
  INSERT INTO sumup_events(merchant_code,external_id,event_type,payload,status,test_mode,occurred_at) VALUES('MV3QH48B','S3-at-list-'||price_event,'SALE',s,'koad',true,'2026-12-06T15:00:00Z') RETURNING id INTO price_event;
  result:=sumup_process_sale(price_event);
  IF NOT EXISTS(SELECT 1 FROM pos_transaction_items WHERE transaction_id=(result->>'transaction_id')::uuid AND list_price_ore=38077 AND price_deviation_ore IS NULL AND review_status='ok') THEN RAISE EXCEPTION 'At-list falsely flagged'; END IF;
  RAISE EXCEPTION USING ERRCODE='ZX003',MESSAGE='S3 assertions passed; rollback';
 EXCEPTION WHEN SQLSTATE 'ZX003' THEN NULL;
 END;
 IF EXISTS(SELECT 1 FROM sumup_events WHERE id IN(event_id,cb_event,price_event)) THEN RAISE EXCEPTION 'Test events remain'; END IF;
END $$;

-- Daily-report persistence is separate from the summary; verify both.
DO $$ DECLARE e uuid:=gen_random_uuid(); s jsonb; r jsonb; rep uuid; before_g numeric; after_g numeric; cb bigint;
BEGIN BEGIN
 INSERT INTO daily_reports(store_id,report_date,currency,comment) VALUES('93adfded-5d68-41e3-9b00-c3b3db4f5ee4','2026-12-05','CHF','S3 rollback synthetic report') RETURNING id INTO rep;
 PERFORM daily_report_fill_pos('93adfded-5d68-41e3-9b00-c3b3db4f5ee4','2026-12-05'); SELECT pos_gross_sales INTO before_g FROM daily_reports WHERE id=rep;
 SELECT payload INTO s FROM sumup_events WHERE id='c28030fa-06e1-4daf-a5f9-0330bbfca950';
 s:=(s-'user_id')||jsonb_build_object('id','S3-daily-'||e,'closed_at','2026-12-05T14:00:00Z','items','[]'::jsonb,'_sumup_chargeback',true);
 INSERT INTO sumup_events(id,merchant_code,external_id,event_type,payload,status,test_mode,occurred_at) VALUES(e,'MCNGCU6L','S3-daily-'||e,'SALE',s,'koad',false,'2026-12-05T14:00:00Z');
 r:=sumup_process_sale(e); IF r->>'status'<>'bearbetad' THEN RAISE EXCEPTION 'Processing failed: %',r; END IF;
 PERFORM daily_report_fill_pos('93adfded-5d68-41e3-9b00-c3b3db4f5ee4','2026-12-05'); SELECT pos_gross_sales,pos_chargebacks_minor INTO after_g,cb FROM daily_reports WHERE id=rep;
 IF after_g IS DISTINCT FROM before_g OR cb<>2750 THEN RAISE EXCEPTION 'Daily chargeback failed'; END IF;
 RAISE EXCEPTION USING ERRCODE='ZX003',MESSAGE='Passed; rollback';
EXCEPTION WHEN SQLSTATE 'ZX003' THEN NULL; END;
IF EXISTS(SELECT 1 FROM sumup_events WHERE id=e) OR EXISTS(SELECT 1 FROM daily_reports WHERE id=rep) THEN RAISE EXCEPTION 'Not restored'; END IF;
END $$;