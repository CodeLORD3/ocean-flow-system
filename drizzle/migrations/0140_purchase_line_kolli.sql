ALTER TABLE public.purchase_report_lines
  ADD COLUMN IF NOT EXISTS kolli integer,
  ADD COLUMN IF NOT EXISTS kolli_saknas boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS parti_saknas boolean NOT NULL DEFAULT false;
ALTER TABLE public.purchase_report_lines
  ADD CONSTRAINT purchase_report_lines_kolli_nonneg CHECK (kolli IS NULL OR kolli >= 0);
COMMENT ON COLUMN public.purchase_report_lines.kolli IS 'Antal kolli/lådor enligt följesedeln';

CREATE OR REPLACE FUNCTION public.post_purchase_report_internal(p_report_id uuid, p_location_id uuid, p_lots jsonb)
 RETURNS uuid[]
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_lot jsonb;
  v_lot_id uuid;
  v_movement_id uuid;
  v_lot_ids uuid[] := '{}';
  v_posted timestamptz;
  v_line_ids uuid[];
  v_supplier uuid;
  v_prod public.products;
  v_fao text;
  v_method text;
BEGIN
  SELECT posted_at, supplier_id INTO v_posted, v_supplier
  FROM public.purchase_reports WHERE id = p_report_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inköpsrapporten hittades inte.';
  END IF;
  IF v_posted IS NOT NULL THEN
    RAISE EXCEPTION 'Rapporten är redan bokförd och kan inte bokföras igen.';
  END IF;
  IF p_lots IS NULL OR jsonb_array_length(p_lots) = 0 THEN
    RAISE EXCEPTION 'Inga partier att bokföra.';
  END IF;

  FOR v_lot IN SELECT * FROM jsonb_array_elements(p_lots) LOOP
    IF (v_lot->>'product_id') IS NULL THEN
      RAISE EXCEPTION 'En rad saknar kopplad produkt och kan inte bokföras.';
    END IF;
    IF COALESCE((v_lot->>'quantity_kg')::numeric, 0) <= 0 THEN
      RAISE EXCEPTION 'Kvantiteten måste vara större än noll för alla partier.';
    END IF;

    SELECT * INTO v_prod FROM public.products WHERE id = (v_lot->>'product_id')::uuid;

    v_fao := NULLIF(v_lot->>'fao_code', '');
    IF v_fao IS NULL THEN v_fao := NULLIF(v_prod.fao_code, ''); END IF;
    IF v_fao IS NULL AND COALESCE(v_prod.species_group, '') <> '' THEN
      SELECT p.fao_code INTO v_fao
        FROM public.products p
       WHERE p.species_group = v_prod.species_group AND COALESCE(p.fao_code, '') <> ''
       GROUP BY p.fao_code
       ORDER BY count(*) DESC
       LIMIT 1;
    END IF;

    IF COALESCE(NULLIF(v_lot->>'fishing_gear', ''), NULLIF(v_lot->>'vessel_name', '')) IS NOT NULL THEN
      v_method := 'Fangad';
    ELSIF v_prod.species_group IN ('lax','regnbage','roding','ostron-gigas','blamussla','pangasius','tilapia','abborre-odlad') THEN
      v_method := 'Odlad';
    ELSE
      v_method := 'Fangad';
    END IF;

    INSERT INTO public.lots (
      lot_number, supplier_lot_id, product_id, quantity_kg, unit_cost, grade,
      best_before, catch_area, catch_date_from, fishing_gear, vessel_name,
      presentation, species_fao_code, latin_name, price_status, status, traceability_required,
      supplier_id, production_method, colli_count
    ) VALUES (
      public.next_internal_lot_number(),
      NULLIF(v_lot->>'supplier_lot_number', ''),
      (v_lot->>'product_id')::uuid,
      (v_lot->>'quantity_kg')::numeric,
      NULLIF(v_lot->>'unit_cost', '')::numeric,
      NULLIF(v_lot->>'grade', ''),
      NULLIF(v_lot->>'best_before', '')::date,
      NULLIF(v_lot->>'catch_area', ''),
      NULLIF(v_lot->>'catch_date_from', '')::date,
      NULLIF(v_lot->>'fishing_gear', ''),
      NULLIF(v_lot->>'vessel_name', ''),
      NULLIF(v_lot->>'presentation', ''),
      v_fao,
      COALESCE(NULLIF(v_lot->>'latin_name', ''), NULLIF(v_prod.latin_name, '')),
      'preliminar', 'aktiv', true,
      v_supplier,
      v_method,
      NULLIF(v_lot->>'colli', '')::integer
    ) RETURNING id INTO v_lot_id;

    INSERT INTO public.stock_movements (
      product_id, location_id, lot_id, movement_type, quantity_kg, unit_cost,
      reference_type, reference_id, note
    ) VALUES (
      (v_lot->>'product_id')::uuid,
      p_location_id,
      v_lot_id,
      'inleverans',
      (v_lot->>'quantity_kg')::numeric,
      NULLIF(v_lot->>'unit_cost', '')::numeric,
      'purchase_report',
      p_report_id,
      'Följesedel — parti ' || COALESCE(NULLIF(v_lot->>'supplier_lot_number', ''), 'utan leverantörsparti')
        || COALESCE(', ' || NULLIF(v_lot->>'colli', '') || ' kolli', '')
    ) RETURNING id INTO v_movement_id;

    SELECT array_agg(x::uuid) INTO v_line_ids
    FROM jsonb_array_elements_text(COALESCE(v_lot->'line_ids', '[]'::jsonb)) AS x;

    IF v_line_ids IS NOT NULL THEN
      UPDATE public.purchase_report_lines
      SET lot_id = v_lot_id,
          movement_id = v_movement_id,
          parent_line_id = CASE
            WHEN id = NULLIF(v_lot->>'parent_line_id', '')::uuid THEN NULL
            ELSE NULLIF(v_lot->>'parent_line_id', '')::uuid
          END
      WHERE id = ANY(v_line_ids);
    END IF;

    v_lot_ids := v_lot_ids || v_lot_id;
  END LOOP;

  UPDATE public.purchase_reports
  SET posted_at = now()
  WHERE id = p_report_id;

  RETURN v_lot_ids;
END;
$function$;