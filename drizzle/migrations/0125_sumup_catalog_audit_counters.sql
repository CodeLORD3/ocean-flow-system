ALTER TABLE public.sumup_catalog_audits
  ADD COLUMN vat_diff_count integer NOT NULL DEFAULT 0 CHECK (vat_diff_count >= 0),
  ADD COLUMN unit_diff_count integer NOT NULL DEFAULT 0 CHECK (unit_diff_count >= 0),
  ADD COLUMN missing_sku_count integer NOT NULL DEFAULT 0 CHECK (missing_sku_count >= 0);
COMMENT ON COLUMN public.sumup_catalog_audits.vat_diff_count IS 'SKU-matched catalog rows with different VAT rates.';
COMMENT ON COLUMN public.sumup_catalog_audits.unit_diff_count IS 'SKU-matched catalog rows with different kilogram unit flags.';
COMMENT ON COLUMN public.sumup_catalog_audits.missing_sku_count IS 'Uploaded SumUp catalog rows without an SKU.';