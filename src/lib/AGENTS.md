- Whole-order labels pick a lot in three steps (`orderPartiSteg`): received lot, else latest created lot, else a temporary official lot from `ensureTemporaryLot` (`src/lib/temporaryLots.ts`, one per order line via `field_sources.order_rad_id`, normal `lots` RLS, never stock movements) — so every label carries a traceable lot without touching stock.

- Wholesale packing, picking and shared delivery documents use `orderLineGrouping.ts` for Swedish category/name ordering and category counts, preserving source rows and financial calculations.

- Absence in attest: `src/lib/attestAbsence.ts` decides how an approved absence day is shown and which choices exist (approve = stamped time, never schedule time); trigger `attestations_absence_schema_guard` rejects new schedule-time decisions on such days — so absence is never paid twice as work.
- Live customer-order totals on /orders: rules only in `src/lib/customerOrderTotals.ts` (grouped by name + unit), one shared query and realtime channel in `useLiveCustomerOrderTotals`, read-only — so strip, tab and cards never show different numbers.
