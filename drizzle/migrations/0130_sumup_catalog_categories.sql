CREATE TABLE public.sumup_catalog_categories (
  category text PRIMARY KEY,
  in_pos boolean NOT NULL DEFAULT false,
  note text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT SELECT ON public.sumup_catalog_categories TO authenticated;
GRANT ALL ON public.sumup_catalog_categories TO service_role;
ALTER TABLE public.sumup_catalog_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Inloggade läser kassakategorier" ON public.sumup_catalog_categories FOR SELECT TO authenticated USING (true);

INSERT INTO public.sumup_catalog_categories (category, in_pos, note)
SELECT c, c = ANY (ARRAY['Färsk Fisk','Skaldjur','Rökta Produkter','Sillar','Löjrom & Kaviar','Delikatesser','Såser & Röror','Varmkök','Fisk','Frukt & Grönt','Konserver & Torkat','Frys','Emballage & Förbrukning']),
  'S1g seed 6 december 2026'
FROM (SELECT DISTINCT category AS c FROM public.products WHERE category IS NOT NULL AND btrim(category) <> '') s
ON CONFLICT (category) DO NOTHING;

CREATE OR REPLACE FUNCTION public.sumup_set_catalog_category(_category text, _in_pos boolean)
RETURNS public.sumup_catalog_categories
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.sumup_catalog_categories;
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(), 'admin') OR public.is_platform_admin(auth.uid())) THEN
    RAISE EXCEPTION 'Endast administratör' USING ERRCODE = '42501';
  END IF;
  IF _category IS NULL OR btrim(_category) = '' OR _in_pos IS NULL THEN RAISE EXCEPTION 'Kategori och val krävs'; END IF;
  INSERT INTO public.sumup_catalog_categories (category, in_pos, updated_at, updated_by)
  VALUES (_category, _in_pos, now(), auth.uid())
  ON CONFLICT (category) DO UPDATE SET in_pos = EXCLUDED.in_pos, updated_at = now(), updated_by = auth.uid()
  RETURNING * INTO r;
  RETURN r;
END $$;
REVOKE EXECUTE ON FUNCTION public.sumup_set_catalog_category(text, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.sumup_set_catalog_category(text, boolean) TO authenticated, service_role;

ALTER TABLE public.sumup_catalog_audits ADD COLUMN IF NOT EXISTS outside_pos_count integer NOT NULL DEFAULT 0;