DO $patch$
DECLARE def text; old text; replacement text;
BEGIN
 SELECT pg_get_functiondef('public.sumup_process_sale(uuid)'::regprocedure) INTO def;
 old:='IF p.id IS NOT NULL AND mp.id IS NULL THEN SELECT * INTO mp FROM sumup_product_map WHERE merchant_code=e.merchant_code AND product_id=p.id AND not_stocked ORDER BY id LIMIT 1; IF mp.id IS NOT NULL THEN stocked:=false; END IF; END IF;';
 replacement:='IF p.id IS NOT NULL AND mp.id IS NULL THEN SELECT * INTO mp FROM sumup_product_map WHERE (merchant_code=e.merchant_code OR merchant_code IS NULL) AND ((catalog IS NOT NULL AND catalog_reference=catalog) OR external_name_key=lower(clean_name)) ORDER BY (catalog_reference=catalog) DESC NULLS LAST,merchant_code NULLS LAST,id LIMIT 1; IF mp.id IS NOT NULL AND mp.not_stocked THEN stocked:=false; END IF; END IF;';
 IF position(old IN def)=0 THEN RAISE EXCEPTION 'Expected SumUp matching clause missing'; END IF;
 EXECUTE replace(def,old,replacement);
END $patch$;