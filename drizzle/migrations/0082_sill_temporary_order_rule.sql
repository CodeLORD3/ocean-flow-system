CREATE TABLE public.store_order_blocks (
  product_id uuid PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
  blocked_until date NOT NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.store_order_blocks TO authenticated;
GRANT ALL ON public.store_order_blocks TO service_role;
ALTER TABLE public.store_order_blocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "store_order_blocks read" ON public.store_order_blocks FOR SELECT TO authenticated USING (true);
CREATE POLICY "store_order_blocks admin write" ON public.store_order_blocks FOR ALL TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));

CREATE OR REPLACE FUNCTION public.block_restricted_shop_order_line()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_until date; v_name text;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.product_id IS NOT DISTINCT FROM OLD.product_id THEN RETURN NEW; END IF;
  SELECT b.blocked_until, p.name INTO v_until, v_name FROM store_order_blocks b JOIN products p ON p.id=b.product_id
   WHERE b.product_id = NEW.product_id AND (now() AT TIME ZONE 'Europe/Stockholm')::date <= b.blocked_until;
  IF FOUND THEN
    RAISE EXCEPTION '% kan inte beställas till och med %. Beställ 2hg eller 3hg i stället.', v_name, to_char(v_until,'YYYY-MM-DD');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_block_restricted_shop_order_line BEFORE INSERT OR UPDATE OF product_id ON public.shop_order_lines
  FOR EACH ROW EXECUTE FUNCTION public.block_restricted_shop_order_line();

-- 3hg-varianter
INSERT INTO public.products (sku, name, category, unit, cost_price, wholesale_price, retail_suggested, origin, supplier_id, active, hs_code,
  weight_per_piece, nominal_weight_kg, parent_product_id, producer, shelf_life_days, latin_name, species_group, fao_code, traceability_exempt,
  allergens, may_contain, allergens_checked, shelf_life_open_days, exempt_species_data, purchasable, family_id, purchase_lead_days,
  is_production_item, dold_i_partnerfeed, ingredients_text, ingredients_source, ingredients_checked_at, ingredients_checked_by,
  sub_ingredients_missing, declaration_not_required)
SELECT replace(v.sku,'-2HG','-3HG'), replace(v.name,' 2hg',' 3hg'), v.category, 'st', round(v.cost_price*1.5,2), round(v.wholesale_price*1.5,2),
  CASE WHEN v.retail_suggested IS NULL THEN NULL ELSE round(v.retail_suggested*1.5,2) END, v.origin, v.supplier_id, v.active, v.hs_code,
  0.3, 0.3, v.parent_product_id, v.producer, v.shelf_life_days, v.latin_name, v.species_group, v.fao_code, v.traceability_exempt,
  v.allergens, v.may_contain, v.allergens_checked, v.shelf_life_open_days, v.exempt_species_data, v.purchasable, v.family_id, v.purchase_lead_days,
  v.is_production_item, v.dold_i_partnerfeed, v.ingredients_text, v.ingredients_source, v.ingredients_checked_at, v.ingredients_checked_by,
  v.sub_ingredients_missing, v.declaration_not_required
FROM public.products v
WHERE v.sku IN ('KK-013-2HG','KK-014-2HG','SI-016-2HG','KK-016-2HG','KK-012-2HG','SI-011-2HG','SI-003-2HG')
  AND NOT EXISTS (SELECT 1 FROM public.products x WHERE x.sku = replace(v.sku,'-2HG','-3HG'));

UPDATE public.products SET active = true WHERE sku IN ('SI-016-2HG','SI-016-3HG');

INSERT INTO public.wholesale_prices (product_id, price_tier_id, price, currency, lock_mode, basis_cost, margin_pct, retail_suggested, valid_from, note)
SELECT n.id, w.price_tier_id, round(w.price*1.5,2), w.currency, w.lock_mode, round(w.basis_cost*1.5,2), w.margin_pct,
  CASE WHEN w.retail_suggested IS NULL THEN NULL ELSE round(w.retail_suggested*1.5,2) END, w.valid_from, '3hg = 1,5 × 2hg'
FROM public.wholesale_prices w JOIN public.products o ON o.id=w.product_id
JOIN public.products n ON n.sku = replace(o.sku,'-2HG','-3HG')
WHERE o.sku IN ('KK-013-2HG','KK-014-2HG','SI-016-2HG','KK-016-2HG','KK-012-2HG','SI-011-2HG','SI-003-2HG');

INSERT INTO public.store_order_blocks (product_id, blocked_until, reason)
SELECT id, date '2027-01-09', 'Tillfälligt: sill bara 2hg/3hg i butiksbeställning'
FROM public.products
WHERE sku ~ '^(KK-013|KK-014|SI-016|KK-016|KK-012|SI-011|SI-003)(|-LOS|-1HG|-5HG|-4KG)$'
ON CONFLICT DO NOTHING;