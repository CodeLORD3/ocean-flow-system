
CREATE OR REPLACE FUNCTION public._pc_autofill(p_actor uuid, p_label text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE run uuid; f text; i int; r record; s jsonb;
BEGIN
  INSERT INTO public.product_completion_runs(kind,label,started_by) VALUES ('auto',p_label,p_actor) RETURNING id INTO run;
  FOR i IN 1..3 LOOP
    FOREACH f IN ARRAY ARRAY['latin_name','species_group','fao_code','origin','allergens','hs_code','category','image_url'] LOOP
      FOR r IN SELECT t.id, to_jsonb(par)->f AS v FROM public.products t JOIN public.products par ON par.id=t.parent_product_id
               WHERE t.active AND public._pc_is_empty(t,f) AND NOT public._pc_is_empty(par,f)
                 AND (f<>'allergens' OR cardinality(par.allergens)>0) LOOP
        PERFORM public._pc_set_field(r.id,f,r.v, CASE WHEN f='image_url' THEN 'förälderbild' ELSE 'arv_förälder' END, run,p_actor,true);
      END LOOP;
    END LOOP;
  END LOOP;
  FOR r IN
    WITH reg AS (
      SELECT species_group sg, min(latin_name) latin, min(fao_code) fao FROM public.products
      WHERE nullif(btrim(species_group),'') IS NOT NULL AND nullif(btrim(latin_name),'') IS NOT NULL AND fao_code ~ '^[A-Z]{3}$'
      GROUP BY species_group HAVING count(DISTINCT latin_name)=1 AND count(DISTINCT fao_code)=1),
    keys AS (SELECT split_part(sg,'-',1) k, min(sg) sg, min(latin) latin, min(fao) fao FROM reg GROUP BY 1 HAVING count(*)=1),
    m AS (SELECT p.id, k.* FROM public.products p JOIN keys k ON
            public._pc_norm(p.name) ~ ('(^|[^a-z])'||k.k) OR (length(k.k)>=5 AND public._pc_norm(p.name) ~ (k.k||'($|[^a-z])'))
          WHERE p.active AND public._pc_fish_category(p.category) AND NOT coalesce(p.exempt_species_data,false)),
    m2 AS (SELECT a.* FROM m a WHERE NOT EXISTS (SELECT 1 FROM m b WHERE b.id=a.id AND b.k<>a.k AND position(a.k IN b.k)>0)),
    uniq AS (SELECT id FROM m2 GROUP BY id HAVING count(*)=1)
    SELECT m2.* , p.species_group cur_sg FROM m2 JOIN uniq USING(id) JOIN public.products p ON p.id=m2.id
  LOOP
    IF nullif(btrim(r.cur_sg),'') IS NOT NULL AND r.cur_sg<>r.sg THEN CONTINUE; END IF;
    PERFORM public._pc_set_field(r.id,'species_group',to_jsonb(r.sg),'artregister',run,p_actor,true);
    PERFORM public._pc_set_field(r.id,'latin_name',to_jsonb(r.latin),'artregister',run,p_actor,true);
    PERFORM public._pc_set_field(r.id,'fao_code',to_jsonb(r.fao),'artregister',run,p_actor,true);
  END LOOP;
  FOR r IN
    WITH p AS (SELECT id, category c, public._pc_norm(name) n, (coalesce(is_production_item,false) OR producer IN ('Produktion','Inköp/Produktion')) own FROM public.products WHERE active AND shelf_life_days IS NULL),
    rules AS (
      SELECT id, 5 d, 'färsk hel fisk' rule FROM p WHERE c IN ('Färsk Fisk','Fisk') AND n ~ '(^|[^a-z])hel' AND n !~ '(file|rygg|loin)'
      UNION ALL SELECT id,3,'filé och rygg' FROM p WHERE c IN ('Färsk Fisk','Fisk') AND n ~ '(file|rygg|loin)' AND n !~ 'rokt'
      UNION ALL SELECT id,21,'rökta' FROM p WHERE c='Rökta Produkter'
      UNION ALL SELECT id,4,'kokta skaldjur' FROM p WHERE c='Skaldjur' AND n ~ 'kokt'
      UNION ALL SELECT id,10,'ostron' FROM p WHERE c='Skaldjur' AND n ~ 'ostron' AND n !~ 'kniv'
      UNION ALL SELECT id,5,'musslor' FROM p WHERE c='Skaldjur' AND n ~ 'mussl'
      UNION ALL SELECT id,10,'skaldjursröror' FROM p WHERE c IN ('Såser & Röror','Såser, Röror & Sylt') AND own AND n ~ 'rora'
      UNION ALL SELECT id,30,'rena såser' FROM p WHERE c IN ('Såser & Röror','Såser, Röror & Sylt') AND own AND n ~ '(sas|sauce|dressing)' AND n !~ 'rora'
      UNION ALL SELECT id,30,'egna sillar' FROM p WHERE c='Sillar' AND own
      UNION ALL SELECT id,365,'fryst löjrom' FROM p WHERE c IN ('Löjrom & Kaviar','Fiskkonserver & Rom') AND n ~ 'lojrom' AND n ~ 'fryst'
      UNION ALL SELECT id,180,'stenbitsrom och tångkaviar' FROM p WHERE c IN ('Löjrom & Kaviar','Fiskkonserver & Rom') AND n ~ '(stenbitsrom|tangkaviar)')
    SELECT id, min(d) d, min(rule) rule FROM rules GROUP BY id HAVING count(*)=1
  LOOP
    PERFORM public._pc_set_field(r.id,'shelf_life_days',to_jsonb(r.d),'hållbarhetsregel: '||r.rule,run,p_actor,true);
  END LOOP;
  SELECT jsonb_object_agg(k, c) INTO s FROM (SELECT field||' · '||source k, count(*) c FROM public.product_field_changes WHERE run_id=run GROUP BY 1) x;
  UPDATE public.product_completion_runs SET summary=coalesce(s,'{}'::jsonb) WHERE id=run;
  PERFORM public._pc_refresh_queue();
  RETURN jsonb_build_object('run_id',run,'summary',coalesce(s,'{}'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public._pc_autofill(uuid,text) FROM PUBLIC, anon, authenticated;
