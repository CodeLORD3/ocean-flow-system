ALTER TABLE public.pos_transactions DROP CONSTRAINT pos_transactions_payment_method_check;
ALTER TABLE public.pos_transactions ADD CONSTRAINT pos_transactions_payment_method_check CHECK (payment_method IN ('kort','kontant','swish','twint','faktura','ovrigt','delad','parked','card','cash','other','external','gift_card'));
CREATE OR REPLACE FUNCTION public.sumup_process_sale(_event_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE e sumup_events%rowtype; m sumup_merchants%rowtype; s jsonb; r jsonb; pay jsonb; tx uuid; iid uuid; loc uuid; p products%rowtype; mp sumup_product_map%rowtype; sku_value text; catalog text; clean_name text; uid text; u text; method text; matched text; review text; qty numeric; rest numeric; take_qty numeric; total integer; sg integer; is_return boolean; unknown_unit boolean; stocked boolean; lot record; mv uuid; first_mv uuid; first_lot uuid; moves integer:=0; unmatched integer:=0; n integer:=0;
BEGIN
 SELECT * INTO e FROM sumup_events WHERE id=_event_id FOR UPDATE;
 IF NOT FOUND OR e.event_type<>'SALE' THEN RAISE EXCEPTION 'SALE-händelse saknas'; END IF;
 IF e.status='bearbetad' THEN RETURN jsonb_build_object('event_id',e.id,'external_id',e.external_id,'status','duplikat','transaction_id',e.transaction_id); END IF;
 IF e.attempts>=5 THEN RETURN jsonb_build_object('event_id',e.id,'external_id',e.external_id,'status','fel','message','Max 5 försök'); END IF;
 UPDATE sumup_events SET attempts=coalesce(attempts,0)+1 WHERE id=e.id;
 BEGIN
 SELECT * INTO STRICT m FROM sumup_merchants WHERE merchant_code=e.merchant_code; s:=e.payload;
 IF (s->>'closed_at')::timestamptz<m.sales_sync_from THEN RAISE EXCEPTION 'Sale före sales_sync_from'; END IF;
 IF s#>>'{currency,code}' IS DISTINCT FROM m.currency THEN RAISE EXCEPTION 'valutaavvikelse'; END IF;
 IF s->>'state' IS DISTINCT FROM 'CLOSED' THEN RAISE EXCEPTION 'Sale är inte CLOSED'; END IF;
 SELECT id INTO tx FROM pos_transactions WHERE source='sumup' AND external_id=e.external_id;
 IF tx IS NOT NULL THEN UPDATE sumup_events SET status='bearbetad',transaction_id=tx,processed_at=now(),last_error=NULL WHERE id=e.id; RETURN jsonb_build_object('event_id',e.id,'external_id',e.external_id,'status','duplikat','transaction_id',tx); END IF;
 total:=(s#>>'{price,gross_amount}')::integer;
 is_return:=total<0 OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(s->'payments','[]')) v WHERE v->>'type'='unreferenced_refund'); sg:=CASE WHEN is_return THEN -1 ELSE 1 END;
 SELECT v INTO pay FROM jsonb_array_elements(coalesce(s->'payments','[]')) v WHERE v->>'status'='SUCCESSFUL' ORDER BY abs((v->>'amount')::numeric) DESC LIMIT 1;
 method:=CASE pay->>'method' WHEN 'card' THEN 'card' WHEN 'cash' THEN 'cash' WHEN 'apm' THEN CASE WHEN pay->>'apm_type'='twint' THEN 'twint' ELSE 'other' END WHEN 'external' THEN 'external' WHEN 'apple_pay' THEN 'card' WHEN 'google_pay' THEN 'card' WHEN 'gift_card' THEN 'gift_card' ELSE 'other' END;
 INSERT INTO pos_transactions(source,external_id,external_receipt_no,occurred_at,currency,total_ore,vat_breakdown,payment_method,payment_details,store_id,legal_entity_id,external_cashier,status,test_mode) VALUES('sumup',e.external_id,e.transaction_code,(s->>'closed_at')::timestamptz,m.currency,total,coalesce((SELECT jsonb_agg(jsonb_build_object('rate',(v->>'percentage')::numeric/100000,'vat',(v->>'tax_amount')::numeric,'net',(v->>'net_amount')::numeric,'gross',(v->>'gross_amount')::numeric)) FROM jsonb_array_elements(coalesce(s#>'{price,taxes}','[]')) v),'[]'),method,coalesce(s->'payments','[]'),m.store_id,m.legal_entity_id,s->>'user_id',CASE WHEN is_return THEN 'reversed' ELSE 'completed' END,e.test_mode) RETURNING id INTO tx;
 SELECT id INTO loc FROM storage_locations WHERE store_id=m.store_id AND location_type='butik' AND active AND parent_location_id IS NULL ORDER BY id LIMIT 1;
 FOR r IN SELECT value FROM jsonb_array_elements(coalesce(s->'items','[]')) LOOP
 n:=n+1; p:=NULL; mp:=NULL; matched:='okopplad'; stocked:=true; first_mv:=NULL; first_lot:=NULL;
 sku_value:=nullif(trim(r#>>'{references,sku}'),''); catalog:=nullif(r#>>'{references,catalog_reference}',''); clean_name:=trim(regexp_replace(r->>'name','^\s*[0-9]+([.,][0-9]+)?\s*(kg|g)\s+','','i'));
 uid:=coalesce(r#>>'{unit_of_measure,unit_id}',''); u:=CASE WHEN uid LIKE 'weight.%' THEN 'kg' ELSE 'st' END; unknown_unit:=uid LIKE 'weight.%' AND uid NOT IN ('weight.kilogram','weight.gram'); qty:=abs((r->>'quantity')::numeric); IF uid='weight.gram' THEN qty:=qty/1000; END IF; IF qty IS NULL THEN RAISE EXCEPTION 'Ogiltig kvantitet'; END IF;
 IF r->>'type'='CATALOG' THEN
 IF sku_value IS NOT NULL THEN SELECT * INTO p FROM products WHERE lower(sku)=lower(sku_value) ORDER BY id LIMIT 1; IF p.id IS NOT NULL THEN matched:='sku'; END IF; END IF;
 IF p.id IS NULL AND catalog IS NOT NULL THEN SELECT * INTO mp FROM sumup_product_map WHERE merchant_code=e.merchant_code AND catalog_reference=catalog ORDER BY id LIMIT 1; END IF;
 IF p.id IS NULL AND mp.id IS NULL THEN SELECT * INTO mp FROM sumup_product_map WHERE (merchant_code=e.merchant_code OR merchant_code IS NULL) AND external_name_key=lower(clean_name) ORDER BY merchant_code NULLS LAST,id LIMIT 1; END IF;
 IF mp.id IS NOT NULL THEN stocked:=NOT coalesce(mp.not_stocked,false); IF mp.product_id IS NOT NULL THEN SELECT * INTO p FROM products WHERE id=mp.product_id; matched:=CASE WHEN mp.catalog_reference=catalog THEN 'catalog_reference' ELSE 'mappning' END; END IF; END IF;
 IF p.id IS NOT NULL AND mp.id IS NULL THEN SELECT * INTO mp FROM sumup_product_map WHERE merchant_code=e.merchant_code AND product_id=p.id AND not_stocked ORDER BY id LIMIT 1; IF mp.id IS NOT NULL THEN stocked:=false; END IF; END IF;
 IF p.id IS NULL AND stocked THEN unmatched:=unmatched+1;
 IF mp.id IS NOT NULL THEN UPDATE sumup_product_map SET unmatched_count=unmatched_count+1,last_seen_at=now(),catalog_reference=coalesce(catalog,catalog_reference),external_sku=coalesce(sku_value,external_sku) WHERE id=mp.id;
 ELSE INSERT INTO sumup_product_map(merchant_code,external_name,catalog_reference,external_sku,unmatched_count,last_seen_at) VALUES(e.merchant_code,clean_name,catalog,sku_value,1,now()) ON CONFLICT (coalesce(merchant_code,''),external_name_key) DO UPDATE SET unmatched_count=sumup_product_map.unmatched_count+1,last_seen_at=now(),catalog_reference=coalesce(EXCLUDED.catalog_reference,sumup_product_map.catalog_reference),external_sku=coalesce(EXCLUDED.external_sku,sumup_product_map.external_sku); END IF; END IF;
 ELSIF r->>'type'='CUSTOM' THEN unmatched:=unmatched+1; stocked:=false; ELSE stocked:=false; END IF;
 review:=CASE WHEN unknown_unit THEN 'okand_enhet' WHEN r->>'type'='CUSTOM' THEN 'okopplad' WHEN NOT stocked THEN 'not_stocked' WHEN p.id IS NULL THEN 'okopplad' ELSE 'ok' END;
 INSERT INTO pos_transaction_items(transaction_id,product_id,product_name,sku,quantity,unit,pos_unit,unit_price_ore,line_total_ore,vat_rate,external_line_no,quantity_source,external_quantity,review_status,matched_by,sumup_item_type,catalog_reference,external_sku,sumup_features) VALUES(tx,p.id,r->>'name',p.sku,sg*qty,u,u,(r#>>'{price,unit_amount}')::integer,(r#>>'{price,total_gross_amount_final}')::integer,coalesce((r#>>'{price,taxes_final,0,percentage}')::numeric/100000,0),n,'sales_api',(r->>'quantity')::numeric,review,matched,r->>'type',catalog,sku_value,coalesce(r->'features','[]')) RETURNING id INTO iid;
 IF e.test_mode OR p.id IS NULL OR NOT stocked OR unknown_unit OR qty=0 OR r->>'type'<>'CATALOG' THEN CONTINUE; END IF; IF loc IS NULL THEN RAISE EXCEPTION 'Butik saknar försäljningslager'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p.id::text||loc::text,0)); rest:=qty;
 IF NOT is_return THEN FOR lot IN SELECT * FROM pos_fefo_lots(p.id,loc) LOOP
 EXIT WHEN rest<=0; take_qty:=least(rest,lot.available); IF take_qty<=0 THEN CONTINUE; END IF;
 INSERT INTO stock_movements(product_id,location_id,lot_id,movement_type,quantity_kg,quantity_pieces,unit_cost,reference_type,reference_id,note) VALUES(p.id,loc,lot.lot_id,'forsaljning',-take_qty,CASE WHEN u='st' THEN -round(take_qty) END,lot.unit_cost,'pos_transaction_item',iid,'SumUp SALE '||e.external_id) RETURNING id INTO mv;
 moves:=moves+1; IF first_mv IS NULL THEN first_mv:=mv; first_lot:=lot.lot_id; END IF; rest:=rest-take_qty;
 END LOOP; END IF;
 IF rest>0 THEN INSERT INTO stock_movements(product_id,location_id,lot_id,movement_type,quantity_kg,quantity_pieces,reference_type,reference_id,note) VALUES(p.id,loc,NULL,'forsaljning',CASE WHEN is_return THEN rest ELSE -rest END,CASE WHEN u='st' THEN CASE WHEN is_return THEN round(rest) ELSE -round(rest) END END,'pos_transaction_item',iid,CASE WHEN is_return THEN 'Retur SumUp SALE '||e.external_id||' (ursprungskvitto okänt)' ELSE 'SumUp SALE '||e.external_id||' (utan parti, undersaldo)' END) RETURNING id INTO mv; moves:=moves+1; IF first_mv IS NULL THEN first_mv:=mv; END IF; END IF;
 UPDATE pos_transaction_items SET movement_id=first_mv,lot_id=first_lot WHERE id=iid;
 END LOOP;
 UPDATE sumup_events SET status='bearbetad',transaction_id=tx,processed_at=now(),last_error=NULL WHERE id=e.id;
 RETURN jsonb_build_object('event_id',e.id,'external_id',e.external_id,'status','bearbetad','transaction_id',tx,'movements',moves,'unmatched',unmatched);
 EXCEPTION WHEN OTHERS THEN UPDATE sumup_events SET status='fel',last_error=SQLERRM WHERE id=e.id; RETURN jsonb_build_object('event_id',e.id,'external_id',e.external_id,'status','fel','message',SQLERRM); END;
END $$;
REVOKE ALL ON FUNCTION public.sumup_process_sale(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sumup_process_sale(uuid) TO service_role;