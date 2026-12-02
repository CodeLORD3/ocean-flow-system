ALTER TABLE public.product_declaration_changes ADD COLUMN changed_by_name text;
UPDATE public.product_declaration_changes l SET changed_by_name=concat_ws(' ',s.first_name,s.last_name) FROM public.staff s WHERE l.changed_by=s.user_id AND l.changed_by_name IS NULL;
CREATE OR REPLACE FUNCTION public.product_declaration_audit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE old_doc jsonb; new_doc jsonb; k text; src text; actor_name text;
BEGIN
 old_doc:=CASE WHEN TG_OP='INSERT' THEN '{}'::jsonb ELSE to_jsonb(OLD) END;
 new_doc:=to_jsonb(NEW); src:=coalesce(NEW.ingredients_source,'manuell');
 SELECT concat_ws(' ',first_name,last_name) INTO actor_name FROM public.staff WHERE user_id=auth.uid() LIMIT 1;
 IF TG_OP='UPDATE' AND NEW.ingredients_text IS NOT DISTINCT FROM OLD.ingredients_text AND NEW.ingredients_checked_at IS DISTINCT FROM OLD.ingredients_checked_at AND NEW.ingredients_checked_at IS NOT NULL THEN src:='manuell'; END IF;
 FOREACH k IN ARRAY ARRAY['ingredients_text','ingredients_source','allergens','may_contain','sub_ingredients_missing','declaration_not_required','ingredients_checked_at'] LOOP
  IF new_doc->k IS DISTINCT FROM old_doc->k AND NOT (TG_OP='INSERT' AND (new_doc->k='null'::jsonb OR new_doc->k='[]'::jsonb OR new_doc->k='false'::jsonb)) THEN
   INSERT INTO public.product_declaration_changes(product_id,field,old_value,new_value,source,changed_by,changed_by_name)
   VALUES(NEW.id,k,old_doc->k,new_doc->k,src,auth.uid(),actor_name);
  END IF;
 END LOOP;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.product_declaration_audit() FROM PUBLIC,anon,authenticated;