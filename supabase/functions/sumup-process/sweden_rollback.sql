-- Run through the database data-write tool. All fixtures roll back inside a subtransaction.
DO $$
DECLARE eid uuid; out jsonb; tx uuid; baseline jsonb; checked jsonb; profile jsonb; admin_uid uuid;
BEGIN
 BEGIN
  baseline:=public.pos_day_summary('4d208dcf-cfc0-4724-b2bd-80e72a8337c8',current_date);
  INSERT INTO public.sumup_events(merchant_code,external_id,event_type,status,test_mode,occurred_at,payload)
  VALUES('MRH1WK0Q','s2b-rollback-test','SALE','koad',true,now(),jsonb_build_object(
   'id','s2b-rollback-test','state','CLOSED','closed_at',now(),'currency',jsonb_build_object('code','SEK','scale',2),'tax_mode','NET',
   'price',jsonb_build_object('gross_amount',30000,'taxes','[{"percentage":6000,"net_amount":14151,"tax_amount":849,"gross_amount":15000},{"percentage":25000,"net_amount":12000,"tax_amount":3000,"gross_amount":15000}]'::jsonb),
   'payments','[{"method":"card","amount":20150,"status":"SUCCESSFUL"},{"method":"external","amount":10000,"status":"SUCCESSFUL"}]'::jsonb,
   'items','[{"type":"CATALOG","name":"Laxpaté","quantity":0.724,"unit_of_measure":{"unit_id":"weight.kilogram"},"references":{"sku":"DE-001"},"price":{"unit_amount":20718,"total_gross_amount_final":15000,"taxes_final":[{"percentage":6000}]}},{"type":"CATALOG","name":"Pepparkaksdeg Gille 500g","quantity":1,"references":{"sku":"BRO-001"},"price":{"unit_amount":15000,"total_gross_amount_final":15000,"taxes_final":[{"percentage":25000}]}}]'::jsonb
  )) RETURNING id INTO eid;
  out:=public.sumup_process_sale(eid); IF out->>'status'<>'bearbetad' THEN RAISE EXCEPTION 'Processing failed: %',out; END IF;
  tx:=(out->>'transaction_id')::uuid;
  IF NOT EXISTS(SELECT 1 FROM pos_transactions WHERE id=tx AND test_mode AND total_ore=30000 AND currency='SEK' AND payment_method='card' AND payment_details->>'tips_minor'='150') THEN RAISE EXCEPTION 'SEK/tips/test failed'; END IF;
  IF (SELECT count(*) FROM pos_transaction_items WHERE transaction_id=tx)<>2 OR EXISTS(SELECT 1 FROM stock_movements WHERE reference_id IN(SELECT id FROM pos_transaction_items WHERE transaction_id=tx)) THEN RAISE EXCEPTION 'Test mode moved stock or lost items'; END IF;
  IF public.pos_day_summary('4d208dcf-cfc0-4724-b2bd-80e72a8337c8',current_date) IS DISTINCT FROM baseline THEN RAISE EXCEPTION 'Test sale leaked into summary'; END IF;
  checked:=public.sumup_process_sale(eid); IF checked->>'status'<>'duplikat' THEN RAISE EXCEPTION 'Duplicate failed'; END IF;
  UPDATE stores SET inventory_location_id=NULL WHERE id='4d208dcf-cfc0-4724-b2bd-80e72a8337c8';
  UPDATE sumup_merchants SET test_mode=false WHERE merchant_code='MRH1WK0Q';
  INSERT INTO sumup_events(merchant_code,external_id,event_type,status,test_mode,occurred_at,payload)
  SELECT merchant_code,'s2b-rollback-missing-stock',event_type,'koad',false,now(),payload FROM sumup_events WHERE id=eid RETURNING id INTO eid;
  out:=public.sumup_process_sale(eid); IF out->>'status'<>'bearbetad' THEN RAISE EXCEPTION 'Missing stock blocked sale: %',out; END IF;
  tx:=(out->>'transaction_id')::uuid;
  IF (SELECT count(*) FROM pos_transaction_items WHERE transaction_id=tx AND review_status='lager_saknas')<>2 THEN RAISE EXCEPTION 'Missing stock review failed'; END IF;
  IF EXISTS(SELECT 1 FROM stock_movements WHERE reference_id IN(SELECT id FROM pos_transaction_items WHERE transaction_id=tx)) THEN RAISE EXCEPTION 'Missing stock moved stock'; END IF;
  INSERT INTO sumup_events(merchant_code,external_id,event_type,status,test_mode,occurred_at,payload)
  SELECT merchant_code,'s2b-rollback-no-tax',event_type,'koad',true,now(),jsonb_set(payload,'{tax_mode}','"NO_TAX"') FROM sumup_events WHERE id=eid RETURNING id INTO eid;
  out:=public.sumup_process_sale(eid); IF out->>'status'<>'bearbetad' THEN RAISE EXCEPTION 'NO_TAX sale blocked'; END IF;
  IF (SELECT count(*) FROM pos_transaction_items WHERE transaction_id=(out->>'transaction_id')::uuid AND vat_rate=0 AND review_status='moms_saknas')<>2 THEN RAISE EXCEPTION 'NO_TAX review failed'; END IF;
  SELECT to_jsonb(m)||'{"active":true}'::jsonb INTO profile FROM sumup_merchants m WHERE merchant_code='MRH1WK0Q';
  PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000000',true);
  BEGIN PERFORM sumup_save_merchant(profile,true); RAISE EXCEPTION 'Non-admin saved profile'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Endast administratör' THEN RAISE; END IF; END;
  SELECT user_id INTO STRICT admin_uid FROM user_roles WHERE role='admin' LIMIT 1;
  PERFORM set_config('request.jwt.claim.sub',admin_uid::text,true);
  INSERT INTO nimpos_store_map(store_code,store_id,active) VALUES('s2b-rollback-source','4d208dcf-cfc0-4724-b2bd-80e72a8337c8',true);
  BEGIN PERFORM sumup_save_merchant(profile,false); RAISE EXCEPTION 'Nimpos confirmation not enforced'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'nimpos_confirmation_required' THEN RAISE; END IF; END;
  PERFORM sumup_save_merchant(profile,true);
  IF EXISTS(SELECT 1 FROM nimpos_store_map WHERE store_id='4d208dcf-cfc0-4724-b2bd-80e72a8337c8' AND active) OR NOT EXISTS(SELECT 1 FROM sumup_merchants WHERE merchant_code='MRH1WK0Q' AND active) THEN RAISE EXCEPTION 'Single source activation failed'; END IF;
  RAISE EXCEPTION USING ERRCODE='Z0001',MESSAGE='All S2b assertions passed; rollback fixtures';
 EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL;
 END;
END $$;