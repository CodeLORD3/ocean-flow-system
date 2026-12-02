ALTER TABLE public.products
 ADD COLUMN ingredients_text text,
 ADD COLUMN ingredients_source text,
 ADD COLUMN ingredients_checked_at timestamptz,
 ADD COLUMN ingredients_checked_by uuid,
 ADD COLUMN sub_ingredients_missing boolean NOT NULL DEFAULT false,
 ADD COLUMN declaration_not_required boolean NOT NULL DEFAULT false;

CREATE TABLE public.product_declaration_changes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
 field text NOT NULL,
 old_value jsonb,
 new_value jsonb,
 source text NOT NULL,
 changed_by uuid,
 changed_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.product_declaration_changes TO authenticated;
GRANT ALL ON public.product_declaration_changes TO service_role;
ALTER TABLE public.product_declaration_changes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read declaration changes" ON public.product_declaration_changes FOR SELECT TO authenticated USING ((select public.is_staff()));
CREATE INDEX product_declaration_changes_product_time_idx ON public.product_declaration_changes(product_id, changed_at DESC);
CREATE INDEX product_declaration_changes_actor_idx ON public.product_declaration_changes(changed_by);

CREATE VIEW public.effective_product_declarations WITH (security_invoker = true) AS
WITH RECURSIVE ancestors AS (
 SELECT id AS product_id, id AS ancestor_id, parent_product_id, 0 AS depth, ARRAY[id] AS path FROM public.products
 UNION ALL
 SELECT a.product_id,p.id,p.parent_product_id,a.depth+1,a.path||p.id
 FROM ancestors a JOIN public.products p ON p.id=a.parent_product_id
 WHERE a.depth<20 AND NOT p.id=ANY(a.path)
)
SELECT p.id,p.sku,p.name,p.category,p.active,p.parent_product_id,p.ingredients_text AS own_ingredients_text,
 p.ingredients_source AS own_ingredients_source,p.allergens AS own_allergens,
 i.ingredients_text,i.ingredients_source,
 CASE WHEN i.id<>p.id THEN 'arv från förälder' ELSE i.ingredients_source END AS effective_source,
 CASE WHEN i.id<>p.id THEN i.id END AS inherited_from,
 i.ingredients_checked_at,i.ingredients_checked_by,
 coalesce(i.sub_ingredients_missing,p.sub_ingredients_missing) AS sub_ingredients_missing,
 coalesce(al.allergens,p.allergens,'{}'::text[]) AS allergens,
 p.may_contain,p.declaration_not_required,p.shelf_life_days
FROM public.products p
LEFT JOIN LATERAL (
 SELECT q.* FROM ancestors a JOIN public.products q ON q.id=a.ancestor_id
 WHERE a.product_id=p.id AND nullif(btrim(q.ingredients_text),'') IS NOT NULL ORDER BY a.depth LIMIT 1
) i ON true
LEFT JOIN LATERAL (
 SELECT q.allergens FROM ancestors a JOIN public.products q ON q.id=a.ancestor_id
 WHERE a.product_id=p.id AND cardinality(q.allergens)>0 ORDER BY a.depth LIMIT 1
) al ON true;
GRANT SELECT ON public.effective_product_declarations TO authenticated,service_role;

CREATE FUNCTION public.product_declaration_validate() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE text_changed boolean; allergen_changed boolean; confirmed boolean;
BEGIN
 IF NEW.ingredients_source IS NOT NULL AND NEW.ingredients_source NOT IN ('recept','leverantorsspec','dabas','manuell') THEN
  RAISE EXCEPTION 'Ogiltig ingredienskälla';
 END IF;
 IF TG_OP='INSERT' THEN
  NEW.ingredients_checked_at:=NULL; NEW.ingredients_checked_by:=NULL;
  RETURN NEW;
 END IF;
 text_changed:=NEW.ingredients_text IS DISTINCT FROM OLD.ingredients_text;
 allergen_changed:=NEW.allergens IS DISTINCT FROM OLD.allergens OR NEW.may_contain IS DISTINCT FROM OLD.may_contain;
 confirmed:=NEW.ingredients_checked_at IS DISTINCT FROM OLD.ingredients_checked_at AND NEW.ingredients_checked_at IS NOT NULL;
 IF allergen_changed AND NOT text_changed AND NOT confirmed THEN
  RAISE EXCEPTION 'Ändra ingrediensförteckningen samtidigt eller bekräfta allergenerna manuellt.';
 END IF;
 IF confirmed THEN
  NEW.ingredients_checked_at:=now(); NEW.ingredients_checked_by:=auth.uid();
 ELSIF text_changed OR allergen_changed OR NEW.sub_ingredients_missing IS DISTINCT FROM OLD.sub_ingredients_missing OR NEW.ingredients_source IS DISTINCT FROM OLD.ingredients_source THEN
  NEW.ingredients_checked_at:=NULL; NEW.ingredients_checked_by:=NULL;
 ELSE
  NEW.ingredients_checked_by:=OLD.ingredients_checked_by;
 END IF;
 IF text_changed AND NOT confirmed THEN NEW.allergens_checked:=false; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER product_declaration_validate BEFORE INSERT OR UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.product_declaration_validate();

CREATE FUNCTION public.product_declaration_audit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE old_doc jsonb; new_doc jsonb; k text; src text;
BEGIN
 old_doc:=CASE WHEN TG_OP='INSERT' THEN '{}'::jsonb ELSE to_jsonb(OLD) END;
 new_doc:=to_jsonb(NEW);
 src:=coalesce(NEW.ingredients_source,'manuell');
 IF TG_OP='UPDATE' AND NEW.ingredients_text IS NOT DISTINCT FROM OLD.ingredients_text AND NEW.ingredients_checked_at IS DISTINCT FROM OLD.ingredients_checked_at AND NEW.ingredients_checked_at IS NOT NULL THEN src:='manuell'; END IF;
 FOREACH k IN ARRAY ARRAY['ingredients_text','ingredients_source','allergens','may_contain','sub_ingredients_missing','declaration_not_required','ingredients_checked_at'] LOOP
  IF new_doc->k IS DISTINCT FROM old_doc->k AND NOT (TG_OP='INSERT' AND (new_doc->k='null'::jsonb OR new_doc->k='[]'::jsonb OR new_doc->k='false'::jsonb)) THEN
   INSERT INTO public.product_declaration_changes(product_id,field,old_value,new_value,source,changed_by)
   VALUES(NEW.id,k,old_doc->k,new_doc->k,src,auth.uid());
  END IF;
 END LOOP;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.product_declaration_audit() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER product_declaration_audit AFTER INSERT OR UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.product_declaration_audit();

CREATE FUNCTION public.import_product_declarations(p_rows jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE r jsonb; p public.products%rowtype; effective_text text; result jsonb:='[]'::jsonb; codes text[];
BEGIN
 IF NOT public.is_staff() THEN RAISE EXCEPTION 'Ingen behörighet'; END IF;
 IF jsonb_typeof(p_rows)<>'array' OR jsonb_array_length(p_rows)>200 THEN RAISE EXCEPTION 'Högst 200 rader per import'; END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(p_rows) LOOP
  SELECT * INTO p FROM public.products WHERE sku=r->>'sku' FOR UPDATE;
  IF NOT FOUND THEN result:=result||jsonb_build_array(jsonb_build_object('sku',r->>'sku','status','saknas')); CONTINUE; END IF;
  SELECT ingredients_text INTO effective_text FROM public.effective_product_declarations WHERE id=p.id;
  IF nullif(btrim(effective_text),'') IS NOT NULL THEN result:=result||jsonb_build_array(jsonb_build_object('sku',p.sku,'status','bevarad')); CONTINUE; END IF;
  IF nullif(btrim(r->>'ingredients_text'),'') IS NULL THEN RAISE EXCEPTION 'Ingrediensförteckning saknas för %',p.sku; END IF;
  SELECT coalesce(array_agg(DISTINCT c ORDER BY c),'{}'::text[]) INTO codes FROM (
   SELECT unnest(coalesce(p.allergens,'{}'::text[])) c UNION SELECT jsonb_array_elements_text(coalesce(r->'allergens','[]'::jsonb))
  ) t;
  IF EXISTS(SELECT 1 FROM unnest(codes) c WHERE c NOT IN ('fisk','skaldjur','blotdjur','gluten','agg','mjolk','notter','jordnotter','soja','selleri','senap','sesam','sulfit','lupin')) THEN RAISE EXCEPTION 'Okänd allergenkod för %',p.sku; END IF;
  UPDATE public.products SET ingredients_text=r->>'ingredients_text',ingredients_source=r->>'ingredients_source',
   allergens=codes,sub_ingredients_missing=coalesce((r->>'sub_ingredients_missing')::boolean,false) WHERE id=p.id;
  result:=result||jsonb_build_array(jsonb_build_object('sku',p.sku,'status','importerad'));
 END LOOP;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.import_product_declarations(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.import_product_declarations(jsonb) TO authenticated,service_role;