CREATE OR REPLACE FUNCTION public.product_declaration_validate() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE text_changed boolean; allergen_changed boolean; confirmed boolean;
BEGIN
 IF NEW.ingredients_source IS NOT NULL AND NEW.ingredients_source NOT IN ('recept','leverantorsspec','dabas','manuell') THEN RAISE EXCEPTION 'Ogiltig ingredienskälla'; END IF;
 IF TG_OP='INSERT' THEN
  IF NEW.ingredients_checked_at IS NOT NULL THEN
   IF NEW.sub_ingredients_missing THEN RAISE EXCEPTION 'Underingredienser saknas; förteckningen kan inte markeras som kontrollerad.'; END IF;
   NEW.ingredients_checked_at:=now(); NEW.ingredients_checked_by:=auth.uid();
  ELSE NEW.ingredients_checked_by:=NULL; END IF;
  RETURN NEW;
 END IF;
 text_changed:=NEW.ingredients_text IS DISTINCT FROM OLD.ingredients_text;
 allergen_changed:=NEW.allergens IS DISTINCT FROM OLD.allergens OR NEW.may_contain IS DISTINCT FROM OLD.may_contain;
 confirmed:=NEW.ingredients_checked_at IS DISTINCT FROM OLD.ingredients_checked_at AND NEW.ingredients_checked_at IS NOT NULL;
 IF allergen_changed AND NOT text_changed AND NOT confirmed THEN RAISE EXCEPTION 'Ändra ingrediensförteckningen samtidigt eller bekräfta allergenerna manuellt.'; END IF;
 IF confirmed THEN
  IF NEW.sub_ingredients_missing THEN RAISE EXCEPTION 'Underingredienser saknas; förteckningen kan inte markeras som kontrollerad.'; END IF;
  NEW.ingredients_checked_at:=now(); NEW.ingredients_checked_by:=auth.uid();
 ELSIF text_changed OR allergen_changed OR NEW.sub_ingredients_missing IS DISTINCT FROM OLD.sub_ingredients_missing OR NEW.ingredients_source IS DISTINCT FROM OLD.ingredients_source THEN
  NEW.ingredients_checked_at:=NULL; NEW.ingredients_checked_by:=NULL;
 ELSE NEW.ingredients_checked_by:=OLD.ingredients_checked_by; END IF;
 IF text_changed AND NOT confirmed THEN NEW.allergens_checked:=false; END IF;
 RETURN NEW;
END $$;