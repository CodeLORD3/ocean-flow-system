- Whole-order labels pick a lot in three steps (`orderPartiSteg`): received lot, else latest created lot, else a temporary official lot from `ensureTemporaryLot` (`src/lib/temporaryLots.ts`, one per order line via `field_sources.order_rad_id`, normal `lots` RLS, never stock movements) — so every label carries a traceable lot without touching stock.

- Wholesale packing, picking and shared delivery documents use `orderLineGrouping.ts` for Swedish category/name ordering and category counts, preserving source rows and financial calculations.
