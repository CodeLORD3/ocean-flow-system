# Staff presentation

- Mobile schedules render existing view data as seven vertical day lists and share the app scroll container for sticky week navigation; responsive presentation must not duplicate scheduling rules or change access.
- Forgotten clock-outs: managers punch out via `open_clock_ins()` + new `source=manual` rows only (`src/lib/forgottenClockOut.ts`); only users in `clock_out_helpers` may list or punch (checked in `open_clock_ins`/`forgotten_clock_out`), without touching time_entries RLS.
- Stamp edits (Ändra): `correct_time_entries` (same `clock_out_helpers` allowlist) appends `source=correction`/`replace` rows only, keeping in→rast→ut order; preview rule in `src/lib/stampCorrection.ts`.
- Manual clock-in (Lägg till stämpling): `manual_clock_in`/`scheduled_not_clocked_in`/`manual_clock_overlap`, same allowlist; rows built in `src/lib/manualClockIn.ts`.
- All manual/correction punches (RLS `time_entries_manual_insert` and UI) require `can_forgotten_clock_out()` (allowlist `clock_out_helpers`); reading stays with `time_entries_read`.

- Time corrections share `TimeFix` and the protected `day` operation in `save_manual_stamp`; the complete day is checked against immutable expected entry IDs and appended in one transaction, so payroll preview, retro adjustments and audit cannot partially save.

- Manual stamp reason validation is shared by preview/save and enforced before defaults in every helper RPC plus a pre-insert guard; retro annotation is built from the audit reason, so alternate entry points cannot silently omit it.

- Own absence in the personal schedule (Mina pass, Start for employees) is read only by `readOwnAbsence` with the caller's own employee ids and shaped by `src/lib/ownAbsence.ts`; colleague cards and manager views never import it, so an absence reason is shown to nobody but the person, and no access rule is widened.
- Absence totals (own summary and the admin tab "Översikt per person" on /hr-control) come only from `absenceSummary` in `src/lib/ownAbsence.ts` over approved rows; the admin read (`readAbsenceRows(null, …)`) adds no person filter and relies on existing RLS, and the tab also requires the `is_hr_admin` RPC, so no view computes its own totals or widens access.
- One-day sick report ("Sjukanmäl dag"): only `SickDayDialog` via `admin_register_sick_day`/`admin_undo_sick_day` (HR admin checked in the database); start = end, consecutive days join one sick period, open periods are never touched, and shifts, attest and payroll are not written; so no healthy-report is needed and karens is deducted once.
- Absence always carries date and clock times: every registration (`SickDayDialog`, `RegisterAbsenceDialog`, `ShiftAbsenceForm`, own request in Mina pass) uses `useAbsenceTimeDraft` (prefill from the day's shift, times required) and the times live per day in `absence_days.start_time/end_time`, written only by `absence_generate_days`; views read them through `src/lib/absenceTime.ts` and show "tid saknas" when empty, so no view invents a time. A day without a shift stores no hours, so payroll is unchanged.
