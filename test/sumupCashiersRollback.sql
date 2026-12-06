-- Run through the privileged data tool. Every write is rolled back by the
-- intentional exception in the inner subtransaction; assertions otherwise fail.
DO $$
DECLARE admin_id uuid := '0683fc7e-992c-4470-95a0-91ac6dbec98c';
 cashier text := '84b9a3ff-da1d-460a-bac8-56c4375f6952';
 person uuid := '54ca2b70-5bac-4fc2-a8a6-3696b32b8b3a';
 event_id uuid := gen_random_uuid(); sale jsonb; result jsonb; n integer;
 original bigint; original_role text;
BEGIN
 original_role := current_setting('request.jwt.claim.sub',true);
 BEGIN
  PERFORM set_config('request.jwt.claim.sub',admin_id::text,true);
  SELECT sale_count INTO original FROM sumup_cashiers WHERE merchant_code='MCNGCU6L' AND user_id=cashier;
  IF original<>221 THEN RAISE EXCEPTION 'Expected 221 original sales, got %',original; END IF;
  PERFORM sumup_cashier_set('MCNGCU6L',cashier,person,false,NULL);
  n:=sumup_cashier_backfill('MCNGCU6L',cashier);
  IF n<>221 THEN RAISE EXCEPTION 'Expected 221 backfilled, got %',n; END IF;
  IF sumup_cashier_backfill('MCNGCU6L',cashier)<>0 THEN RAISE EXCEPTION 'Backfill must be idempotent'; END IF;
  result:=sumup_seller_report('MCNGCU6L','2026-12-02','2026-12-05');
  IF (result#>>'{totals,receipts}')::integer<>221 OR (result#>>'{totals,sales_minor}')::integer<>2230812
   OR (result#>>'{totals,custom_minor}')::integer<>493500 OR (result#>>'{totals,line_count}')::integer<>815
   OR (result#>>'{totals,unmapped_lines}')::integer<>764 OR (result#>>'{totals,discount_minor}')::integer<>0
   OR (result#>>'{totals,return_count}')::integer<>0 THEN RAISE EXCEPTION 'Real aggregate mismatch: %',result; END IF;
  SELECT payload INTO sale FROM sumup_events WHERE event_type='SALE' AND merchant_code='MCNGCU6L' ORDER BY id LIMIT 1;
  sale:=sale||jsonb_build_object('id','S4b-rollback-'||event_id,'user_id',cashier,'closed_at','2026-12-05T12:00:00Z','items','[]'::jsonb);
  INSERT INTO sumup_events(id,merchant_code,external_id,event_type,payload,status,test_mode,occurred_at)
   VALUES(event_id,'MCNGCU6L','S4b-rollback-'||event_id,'SALE',sale,'koad',true,'2026-12-05T12:00:00Z');
  result:=sumup_process_sale(event_id);
  IF result->>'status'<>'bearbetad' THEN RAISE EXCEPTION 'Sale processing failed: %',result; END IF;
  IF NOT EXISTS(SELECT 1 FROM pos_transactions WHERE id=(result->>'transaction_id')::uuid AND cashier_id=person AND test_mode) THEN RAISE EXCEPTION 'New sale lost cashier'; END IF;
  IF (SELECT sale_count FROM sumup_cashiers WHERE merchant_code='MCNGCU6L' AND user_id=cashier)<>222 THEN RAISE EXCEPTION 'Registration count mismatch'; END IF;
  PERFORM sumup_process_sale(event_id);
  IF (SELECT sale_count FROM sumup_cashiers WHERE merchant_code='MCNGCU6L' AND user_id=cashier)<>222 THEN RAISE EXCEPTION 'Duplicate counted twice'; END IF;
  IF (sumup_seller_report('MCNGCU6L','2026-12-02','2026-12-05')#>>'{totals,receipts}')::integer<>221 THEN RAISE EXCEPTION 'Test transaction leaked'; END IF;
  UPDATE pos_transactions SET test_mode=false,total_ore=-10000,sumup_chargeback=true WHERE id=(result->>'transaction_id')::uuid;
  INSERT INTO pos_transaction_items(transaction_id,product_name,quantity,unit,unit_price_ore,line_total_ore,discount_ore,sumup_item_type,vat_rate)
   VALUES((result->>'transaction_id')::uuid,'Rollback custom',-1,'st',10000,-10000,250,'CUSTOM',0);
  result:=sumup_seller_report('MCNGCU6L','2026-12-02','2026-12-05');
  IF (result#>>'{totals,return_count}')::integer<>1 OR (result#>>'{totals,return_minor}')::integer<>10000
   OR (result#>>'{totals,discount_minor}')::integer<>250 OR (result#>>'{totals,custom_minor}')::integer<>483500
   OR (result#>>'{totals,sales_minor}')::integer<>2220812 THEN RAISE EXCEPTION 'Negative/custom/discount mismatch'; END IF;
  result:=sumup_cashier_set('MCNGCU6L',cashier,NULL,true,NULL);
  IF (result->>'cleared')::integer<>222 THEN RAISE EXCEPTION 'Expected 222 cleared including test sale'; END IF;
  IF EXISTS(SELECT 1 FROM pos_transactions t JOIN sumup_events e ON e.transaction_id=t.id AND e.event_type='SALE' WHERE e.merchant_code='MCNGCU6L' AND t.external_cashier=cashier AND t.cashier_id IS NOT NULL) THEN RAISE EXCEPTION 'Person references remain'; END IF;
  DELETE FROM user_roles WHERE user_id=admin_id;
  result:=sumup_seller_report('MCNGCU6L','2026-12-02','2026-12-05');
  IF jsonb_array_length(result->'rows')<>0 THEN RAISE EXCEPTION 'Unauthorized personal data leaked'; END IF;
  BEGIN
   PERFORM sumup_cashier_set('MCNGCU6L',cashier,person,false,NULL);
   RAISE EXCEPTION 'Unauthorized write accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RAISE EXCEPTION USING ERRCODE='ZX004',MESSAGE='S4b tests passed; rollback';
 EXCEPTION WHEN SQLSTATE 'ZX004' THEN NULL;
 END;
 PERFORM set_config('request.jwt.claim.sub',coalesce(original_role,''),true);
END $$;

-- Own-person filtering and company/store boundary, also fully restored.
DO $$
DECLARE a uuid:='0683fc7e-992c-4470-95a0-91ac6dbec98c'; s uuid; r jsonb;
BEGIN
 BEGIN
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SELECT id INTO s FROM staff WHERE user_id=a;
  IF s IS NULL THEN RAISE EXCEPTION 'Create the temporary test staff before running'; END IF;
  UPDATE staff SET store_id=(SELECT store_id FROM sumup_merchants WHERE merchant_code='MCNGCU6L'),legal_entity_id=(SELECT legal_entity_id FROM sumup_merchants WHERE merchant_code='MCNGCU6L') WHERE id=s;
  PERFORM sumup_cashier_set('MCNGCU6L','84b9a3ff-da1d-460a-bac8-56c4375f6952',s,false,NULL);
  IF sumup_cashier_backfill('MCNGCU6L','84b9a3ff-da1d-460a-bac8-56c4375f6952')<>221 THEN RAISE EXCEPTION 'Own backfill failed'; END IF;
  DELETE FROM user_roles WHERE user_id=a;
  r:=sumup_seller_report('MCNGCU6L','2026-12-02','2026-12-05');
  IF r->>'all'<>'false' OR jsonb_array_length(r->'rows')<>1 OR (r#>>'{totals,receipts}')::int<>221 THEN RAISE EXCEPTION 'Own filter failed'; END IF;
  INSERT INTO user_roles(user_id,role) VALUES(a,'admin');
  BEGIN
   PERFORM sumup_cashier_set('MV3QH48B','84b9a3ff-da1d-460a-bac8-56c4375f6952',s,false,NULL);
   RAISE EXCEPTION 'Wrong store accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM='Wrong store accepted' THEN RAISE; END IF; END;
  RAISE EXCEPTION USING ERRCODE='ZX005',MESSAGE='Own and store checks passed; rollback';
 EXCEPTION WHEN SQLSTATE 'ZX005' THEN NULL; END;
END $$;