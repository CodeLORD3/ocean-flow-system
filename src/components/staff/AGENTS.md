# Staff presentation

- Mobile schedules render existing view data as seven vertical day lists and share the app scroll container for sticky week navigation; responsive presentation must not duplicate scheduling rules or change access.
- Forgotten clock-outs: managers punch out via `open_clock_ins()` + new `source=manual` rows only (`src/lib/forgottenClockOut.ts`); visibility mirrors the `time_entries_manual_insert` policy via `can_manual_punch`.
