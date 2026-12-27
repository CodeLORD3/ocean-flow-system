ALTER TABLE public.work_sites
  ADD COLUMN IF NOT EXISTS mobile_self_punch_mode text NOT NULL DEFAULT 'open',
  ADD COLUMN IF NOT EXISTS self_punch_store_id uuid REFERENCES public.stores(id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'work_sites_mobile_self_punch_mode_check') THEN
    ALTER TABLE public.work_sites ADD CONSTRAINT work_sites_mobile_self_punch_mode_check
      CHECK (mobile_self_punch_mode IN ('open', 'listed_only'));
  END IF;
  -- En arbetsplats för enbart mobilstämpling får inte samtidigt vara butikens
  -- vanliga driftställe: då skulle stämpelklockan och manuella stämplingar hitta den.
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'work_sites_self_punch_store_exclusive') THEN
    ALTER TABLE public.work_sites ADD CONSTRAINT work_sites_self_punch_store_exclusive
      CHECK (self_punch_store_id IS NULL OR store_id IS NULL);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS work_sites_self_punch_store_id_idx
  ON public.work_sites (self_punch_store_id) WHERE self_punch_store_id IS NOT NULL;

COMMENT ON COLUMN public.work_sites.mobile_self_punch_mode IS
  'open = alla med koppling till butiken får mobilstämpla; listed_only = bara mobile_self_punch_staff_ids.';
COMMENT ON COLUMN public.work_sites.self_punch_store_id IS
  'Butik som arbetsplatsen gäller för vid enbart mobilstämpling. store_id är då tomt, så stämpelklockor och manuella stämplingar i butiken påverkas inte.';