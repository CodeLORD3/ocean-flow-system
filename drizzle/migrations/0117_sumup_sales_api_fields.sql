ALTER TABLE public.sumup_merchants ADD COLUMN sales_sync_from timestamptz NOT NULL DEFAULT '2026-12-01 00:00:00 Europe/Zurich'::timestamptz;
ALTER TABLE public.sumup_poll_runs ADD COLUMN mode text NOT NULL DEFAULT 'transactions', ADD COLUMN search_count integer NOT NULL DEFAULT 0, ADD COLUMN error_count integer NOT NULL DEFAULT 0;
ALTER TABLE public.sumup_product_map ADD COLUMN catalog_reference text;
CREATE INDEX sumup_product_map_catalog_reference_idx ON public.sumup_product_map (merchant_code,catalog_reference);
ALTER TABLE public.pos_transaction_items ADD COLUMN sumup_item_type text, ADD COLUMN catalog_reference text, ADD COLUMN external_sku text, ADD COLUMN sumup_features jsonb;
ALTER TABLE public.pos_transactions ADD COLUMN sumup_chargeback boolean NOT NULL DEFAULT false;