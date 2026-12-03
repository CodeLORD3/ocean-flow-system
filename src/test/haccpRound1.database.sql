-- Rollback-only regression checks. Run through the privileged data tool, never as a migration.
-- Existing lots are referenced, never updated. All temporary measurements/deviations are rolled back.
BEGIN;
DO $tests$
DECLARE l uuid; cr record; term uuid; t record; store uuid:='1426d0bb-dd09-46be-9d11-bc96d203eede';
BEGIN
IF public.haccp_dispatch_breach(4,-18) THEN RAISE EXCEPTION 'Exact dispatch limits must pass'; END IF;
IF NOT public.haccp_dispatch_breach(4.1,NULL) THEN RAISE EXCEPTION 'Chilled above 4 must deviate'; END IF;
IF NOT public.haccp_dispatch_breach(4,-17.9) THEN RAISE EXCEPTION 'Frozen warmer than minus 18 must deviate'; END IF;
IF public.haccp_dispatch_breach(3,NULL) THEN RAISE EXCEPTION 'Frozen reading is optional'; END IF;
IF public.haccp_week_check_missing('2026-12-04',0) THEN RAISE EXCEPTION 'Friday cannot be missing for weekly checks'; END IF;
IF NOT public.haccp_week_check_missing('2026-12-05',0) THEN RAISE EXCEPTION 'Saturday must be missing without a weekly check'; END IF;
IF public.haccp_week_check_missing('2026-12-05',1) THEN RAISE EXCEPTION 'Approved weekly check must pass Saturday'; END IF;
IF (SELECT count(*) FROM control_points WHERE store_id=store AND active AND frequency='veckovis' AND name IN ('Golvbrunnar rengjorda','Kylrum rengjort'))<>2 THEN RAISE EXCEPTION 'Both active weekly points required'; END IF;
IF (SELECT haccp_responsible_staff_id FROM stores WHERE id=store) IS DISTINCT FROM '1fe2a904-e61c-4a37-b2e0-ff1399b794b8'::uuid THEN RAISE EXCEPTION 'Mensur must be responsible'; END IF;
IF (SELECT haccp_deputy_staff_id FROM stores WHERE id=store) IS DISTINCT FROM '193d3c4b-f5cc-46c3-a452-a4b5669d2c5a'::uuid THEN RAISE EXCEPTION 'Maebel must be deputy'; END IF;
SELECT id INTO l FROM lots WHERE lot_number='IL-FSAB-2026-0353-01-KOKT' LIMIT 1;
IF l IS NULL THEN RAISE EXCEPTION 'Existing test lot not found'; END IF;
INSERT INTO cooking_records(lot_id,cook_start,cook_end,core_temp_c,brine_temp_c,brine_ph,comment) VALUES(l,now()-interval '10 minutes',now(),75,4,12,'ROLLBACK ONLY HACCP regression test') RETURNING * INTO cr;
IF cr.status<>'godkand' OR cr.brine_status<>'godkand' OR cr.brine_deviation_id IS NOT NULL THEN RAISE EXCEPTION 'Brine at 4, pH without limit must pass'; END IF;
INSERT INTO cooking_records(lot_id,cook_start,cook_end,core_temp_c,brine_temp_c,comment) VALUES(l,now()-interval '10 minutes',now(),75,4.1,'ROLLBACK ONLY HACCP regression test') RETURNING * INTO cr;
IF cr.brine_status<>'avvikelse' OR cr.brine_deviation_id IS NULL THEN RAISE EXCEPTION 'Brine above 4 must create deviation'; END IF;
IF NOT EXISTS(SELECT 1 FROM deviations WHERE id=cr.brine_deviation_id AND source='cooking_brine') THEN RAISE EXCEPTION 'Brine deviation must be linked'; END IF;
INSERT INTO instruments(name,instrument_type,store_id) VALUES('ROLLBACK ONLY test instrument','termometer',store) RETURNING id INTO term;
INSERT INTO instrument_ice_tests(instrument_id,tested_on,reading_c,approved,measured_by_name) VALUES(term,'2026-12-03',10,true,'Rollback test') RETURNING * INTO t;
IF NOT t.approved OR t.reading_c<>10 THEN RAISE EXCEPTION 'Ice test must respect explicit approval without a tolerance'; END IF;
INSERT INTO instrument_ice_tests(instrument_id,tested_on,reading_c,approved,measured_by_name) VALUES(term,'2026-12-03',0,false,'Rollback test') RETURNING * INTO t;
IF t.approved THEN RAISE EXCEPTION 'Zero reading must remain manually rejected'; END IF;
END $tests$;
ROLLBACK;
