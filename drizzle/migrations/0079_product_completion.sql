
CREATE TABLE public.product_completion_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'auto',
  label text,
  started_by uuid,
  started_at timestamptz NOT NULL DEFAULT now(),
  undone_at timestamptz,
  undone_by uuid,
  summary jsonb
);
CREATE TABLE public.product_field_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid REFERENCES public.product_completion_runs(id),
  product_id uuid NOT NULL REFERENCES public.products(id),
  field text NOT NULL,
  old_value jsonb,
  new_value jsonb,
  source text NOT NULL,
  actor uuid,
  is_auto boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  undone_at timestamptz,
  undo_status text
);
CREATE INDEX ON public.product_field_changes(run_id);
CREATE INDEX ON public.product_field_changes(product_id);
CREATE TABLE public.product_completion_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id),
  field text NOT NULL,
  suggestion jsonb,
  suggestion_source text,
  suggestion_note text,
  status text NOT NULL DEFAULT 'öppen' CHECK (status IN ('öppen','godkänd','ändrad','hoppad','löst')),
  final_value jsonb,
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, field)
);
GRANT SELECT ON public.product_completion_runs, public.product_field_changes, public.product_completion_queue TO authenticated;
GRANT ALL ON public.product_completion_runs, public.product_field_changes, public.product_completion_queue TO service_role;
ALTER TABLE public.product_completion_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_field_changes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_completion_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read completion runs" ON public.product_completion_runs FOR SELECT TO authenticated USING (public.is_staff());
CREATE POLICY "staff read field changes" ON public.product_field_changes FOR SELECT TO authenticated USING (public.is_staff());
CREATE POLICY "staff read completion queue" ON public.product_completion_queue FOR SELECT TO authenticated USING (public.is_staff());

CREATE OR REPLACE FUNCTION public._pc_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT public.has_role(auth.uid(),'admin') OR public.is_platform_admin(auth.uid())
$$;

CREATE OR REPLACE FUNCTION public._pc_fish_category(c text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT c IN ('Färsk Fisk','Skaldjur','Sillar','Rökta Produkter','Fiskkonserver & Rom','Löjrom & Kaviar','Fisk','Frys')
$$;

CREATE OR REPLACE FUNCTION public._pc_norm(t text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT translate(lower(coalesce(t,'')),'åäöéèüø','aaoeeuo')
$$;

-- Fältets tomhet för en produkt
CREATE OR REPLACE FUNCTION public._pc_is_empty(p public.products, f text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT CASE f
    WHEN 'allergens' THEN coalesce(cardinality(p.allergens),0)=0 AND NOT coalesce(p.allergens_checked,false)
    WHEN 'shelf_life_days' THEN p.shelf_life_days IS NULL
    WHEN 'shelf_life_open_days' THEN p.shelf_life_open_days IS NULL
    WHEN 'weight_per_piece' THEN p.weight_per_piece IS NULL
    ELSE nullif(btrim(coalesce((to_jsonb(p)->>f),'')),'') IS NULL END
$$;

CREATE OR REPLACE FUNCTION public._pc_set_field(p_id uuid, f text, v jsonb, src text, run uuid, actor uuid, auto boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.products; old jsonb;
BEGIN
  IF f NOT IN ('latin_name','species_group','fao_code','category','origin','shelf_life_days','shelf_life_open_days','allergens','hs_code','weight_per_piece','image_url') THEN
    RAISE EXCEPTION 'Fältet % får inte ändras här', f; END IF;
  SELECT * INTO p FROM public.products WHERE id=p_id FOR UPDATE;
  IF NOT FOUND OR NOT p.active OR NOT public._pc_is_empty(p,f) THEN RETURN false; END IF;
  old := to_jsonb(p)->f;
  EXECUTE format('UPDATE public.products SET %1$I = (jsonb_populate_record(NULL::public.products, jsonb_build_object(%2$L,$1))).%1$I WHERE id=$2', f, f) USING v, p_id;
  INSERT INTO public.product_field_changes(run_id,product_id,field,old_value,new_value,source,actor,is_auto)
  VALUES (run,p_id,f,old,v,src,actor,auto);
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public._pc_refresh_queue() RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE n integer;
BEGIN
  UPDATE public.product_completion_queue q SET status='löst', decided_at=coalesce(q.decided_at,now())
  FROM public.products p WHERE p.id=q.product_id AND q.status='öppen' AND (NOT p.active OR NOT public._pc_is_empty(p,q.field));
  INSERT INTO public.product_completion_queue(product_id, field)
  SELECT p.id, f.field FROM public.products p
  CROSS JOIN LATERAL (VALUES ('latin_name'),('species_group'),('fao_code'),('origin'),('shelf_life_days'),('shelf_life_open_days'),('allergens'),('hs_code'),('weight_per_piece'),('image_url')) f(field)
  WHERE p.active AND public._pc_is_empty(p,f.field)
    AND (f.field NOT IN ('latin_name','species_group','fao_code','origin') OR (public._pc_fish_category(p.category) AND NOT coalesce(p.exempt_species_data,false)))
    AND (f.field <> 'weight_per_piece' OR lower(p.unit)='st')
    AND (f.field <> 'allergens' OR NOT coalesce(p.declaration_not_required,false))
  ON CONFLICT (product_id, field) DO UPDATE SET status='öppen', decided_at=NULL, decided_by=NULL, final_value=NULL
    WHERE public.product_completion_queue.status='löst';
  GET DIAGNOSTICS n = ROW_COUNT; RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public._pc_autofill(p_actor uuid, p_label text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE run uuid; f text; i int; r record; s jsonb;
BEGIN
  INSERT INTO public.product_completion_runs(kind,label,started_by) VALUES ('auto',p_label,p_actor) RETURNING id INTO run;
  -- 1. Arv förälder -> variant (tre varv för flera nivåer)
  FOR i IN 1..3 LOOP
    FOREACH f IN ARRAY ARRAY['latin_name','species_group','fao_code','origin','allergens','hs_code','category','image_url'] LOOP
      FOR r IN SELECT t.id, to_jsonb(par)->f AS v FROM public.products t JOIN public.products par ON par.id=t.parent_product_id
               WHERE t.active AND public._pc_is_empty(t,f) AND NOT public._pc_is_empty(par,f)
                 AND (f<>'allergens' OR cardinality(par.allergens)>0) LOOP
        PERFORM public._pc_set_field(r.id,f,r.v, CASE WHEN f='image_url' THEN 'förälderbild' ELSE 'arv_förälder' END, run,p_actor,true);
      END LOOP;
    END LOOP;
  END LOOP;
  -- 2. Artregister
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
  -- 3. Hållbarhet per varugrupp (bara när exakt en regel passar)
  FOR r IN
    WITH p AS (SELECT id, category c, public._pc_norm(name) n FROM public.products WHERE active AND shelf_life_days IS NULL),
    rules AS (
      SELECT id, 5 d, 'färsk hel fisk' rule FROM p WHERE c IN ('Färsk Fisk','Fisk') AND n ~ '(^|[^a-z])hel' AND n !~ '(file|rygg|loin)'
      UNION ALL SELECT id,3,'filé och rygg' FROM p WHERE c IN ('Färsk Fisk','Fisk') AND n ~ '(file|rygg|loin)' AND n !~ 'rokt'
      UNION ALL SELECT id,21,'rökta' FROM p WHERE c='Rökta Produkter' OR n ~ '(^|[^a-z])(rokt|kallrokt|varmrokt)'
      UNION ALL SELECT id,4,'kokta skaldjur' FROM p WHERE c='Skaldjur' AND n ~ 'kokt'
      UNION ALL SELECT id,10,'ostron' FROM p WHERE n ~ 'ostron'
      UNION ALL SELECT id,5,'musslor' FROM p WHERE n ~ 'mussl'
      UNION ALL SELECT id,10,'skaldjursröror' FROM p WHERE c IN ('Såser & Röror','Såser, Röror & Sylt') AND n ~ 'rora'
      UNION ALL SELECT id,30,'rena såser' FROM p WHERE c IN ('Såser & Röror','Såser, Röror & Sylt') AND n ~ '(sas|sauce|dressing)' AND n !~ 'rora'
      UNION ALL SELECT id,30,'egna sillar' FROM p WHERE c='Sillar'
      UNION ALL SELECT id,365,'fryst löjrom' FROM p WHERE n ~ 'lojrom' AND n ~ 'fryst'
      UNION ALL SELECT id,180,'stenbitsrom och tångkaviar' FROM p WHERE n ~ '(stenbitsrom|tangkaviar)')
    SELECT id, min(d) d, min(rule) rule FROM rules GROUP BY id HAVING count(*)=1
  LOOP
    PERFORM public._pc_set_field(r.id,'shelf_life_days',to_jsonb(r.d),'hållbarhetsregel: '||r.rule,run,p_actor,true);
  END LOOP;
  SELECT jsonb_object_agg(k, c) INTO s FROM (SELECT field||' · '||source k, count(*) c FROM public.product_field_changes WHERE run_id=run GROUP BY 1) x;
  UPDATE public.product_completion_runs SET summary=coalesce(s,'{}'::jsonb) WHERE id=run;
  PERFORM public._pc_refresh_queue();
  RETURN jsonb_build_object('run_id',run,'summary',coalesce(s,'{}'::jsonb));
END $$;

CREATE OR REPLACE FUNCTION public.product_completion_autofill(p_label text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT public._pc_admin() THEN RAISE EXCEPTION 'Endast administratör'; END IF;
  RETURN public._pc_autofill(auth.uid(), p_label);
END $$;

CREATE OR REPLACE FUNCTION public._pc_undo(p_run uuid, p_actor uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c record; cur jsonb; restored int:=0; conflicts int:=0;
BEGIN
  IF EXISTS (SELECT 1 FROM public.product_completion_runs WHERE id=p_run AND undone_at IS NOT NULL) THEN RAISE EXCEPTION 'Körningen är redan ångrad'; END IF;
  FOR c IN SELECT * FROM public.product_field_changes WHERE run_id=p_run AND undone_at IS NULL ORDER BY created_at DESC, id DESC LOOP
    SELECT to_jsonb(p)->c.field INTO cur FROM public.products p WHERE id=c.product_id FOR UPDATE;
    IF cur IS DISTINCT FROM c.new_value THEN
      UPDATE public.product_field_changes SET undone_at=now(), undo_status='ändrat efteråt – lämnat' WHERE id=c.id; conflicts:=conflicts+1; CONTINUE;
    END IF;
    EXECUTE format('UPDATE public.products SET %1$I = (jsonb_populate_record(NULL::public.products, jsonb_build_object(%2$L,$1))).%1$I WHERE id=$2', c.field, c.field) USING c.old_value, c.product_id;
    UPDATE public.product_field_changes SET undone_at=now(), undo_status='återställt' WHERE id=c.id; restored:=restored+1;
  END LOOP;
  UPDATE public.product_completion_runs SET undone_at=now(), undone_by=p_actor WHERE id=p_run;
  PERFORM public._pc_refresh_queue();
  RETURN jsonb_build_object('återställda',restored,'lämnade',conflicts);
END $$;

CREATE OR REPLACE FUNCTION public.product_completion_undo(p_run uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT public._pc_admin() THEN RAISE EXCEPTION 'Endast administratör'; END IF;
  RETURN public._pc_undo(p_run, auth.uid());
END $$;

-- Beslut i attestlistan: action = godkann | andra | hoppa
CREATE OR REPLACE FUNCTION public.product_completion_decide(p_ids uuid[], p_action text, p_value jsonb DEFAULT NULL) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE q record; v jsonb; n int:=0; ok boolean;
BEGIN
  IF NOT public._pc_admin() THEN RAISE EXCEPTION 'Endast administratör'; END IF;
  IF p_action NOT IN ('godkann','andra','hoppa') THEN RAISE EXCEPTION 'Okänt beslut'; END IF;
  FOR q IN SELECT * FROM public.product_completion_queue WHERE id=ANY(p_ids) AND status='öppen' FOR UPDATE LOOP
    IF p_action='hoppa' THEN
      UPDATE public.product_completion_queue SET status='hoppad', decided_by=auth.uid(), decided_at=now() WHERE id=q.id; n:=n+1; CONTINUE;
    END IF;
    v := CASE WHEN p_action='andra' THEN p_value ELSE q.suggestion END;
    IF v IS NULL OR v='null'::jsonb THEN CONTINUE; END IF;
    IF q.field='allergens' THEN
      IF jsonb_typeof(v)<>'array' THEN RAISE EXCEPTION 'Allergener måste vara en lista'; END IF;
      UPDATE public.products SET allergens=ARRAY(SELECT jsonb_array_elements_text(v)), allergens_checked=true WHERE id=q.product_id AND active AND NOT coalesce(allergens_checked,false);
      ok := FOUND;
      IF ok THEN INSERT INTO public.product_field_changes(product_id,field,old_value,new_value,source,actor,is_auto)
        SELECT q.product_id,'allergens',NULL,v,'manuell bekräftelse',auth.uid(),false; END IF;
    ELSE
      ok := public._pc_set_field(q.product_id,q.field,v, CASE WHEN p_action='andra' THEN 'manuell' ELSE 'attesterat förslag ('||coalesce(q.suggestion_source,'förslag')||')' END, NULL, auth.uid(), false);
    END IF;
    UPDATE public.product_completion_queue SET status=CASE WHEN p_action='andra' THEN 'ändrad' ELSE 'godkänd' END, final_value=v, decided_by=auth.uid(), decided_at=now()
      WHERE id=q.id AND ok;
    IF ok THEN n:=n+1; END IF;
  END LOOP;
  RETURN n;
END $$;

-- Förslag (t.ex. från AI) får aldrig gälla allergener
CREATE OR REPLACE FUNCTION public._pc_set_suggestion(p_id uuid, p_value jsonb, p_source text, p_note text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
  UPDATE public.product_completion_queue SET suggestion=p_value, suggestion_source=p_source, suggestion_note=p_note
  WHERE id=p_id AND status='öppen' AND field<>'allergens';
$$;

REVOKE ALL ON FUNCTION public._pc_set_field(uuid,text,jsonb,text,uuid,uuid,boolean), public._pc_autofill(uuid,text), public._pc_undo(uuid,uuid), public._pc_refresh_queue(), public._pc_set_suggestion(uuid,jsonb,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._pc_set_suggestion(uuid,jsonb,text,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.product_completion_autofill(text), public.product_completion_undo(uuid), public.product_completion_decide(uuid[],text,jsonb) TO authenticated;
