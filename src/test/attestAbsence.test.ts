import { describe, expect, it } from "vitest";
import { absenceBlocksSchema, attestAbsenceIndex, attestAbsenceOf, attestAbsenceView, type AttestAbsence } from "@/lib/attestAbsence";

// 18 december 2026 är vintertid: 08:00 svensk tid = 07:00 UTC.
const sched = { sched_from: "2026-12-18T07:00:00Z", sched_to: "2026-12-18T15:30:00Z", scheduled_minutes: 480, tolerance_minutes: 7 };
const semester = (over: Partial<AttestAbsence> = {}): AttestAbsence => ({
  employeeId: "e1", date: "2026-12-18", label: "Semester", isSick: false, start: "08:00:00", end: "16:30:00", hours: 8, extentPct: 100, ...over,
});
const missed = { kind: "missat_pass" as const, minutes: 480 };

describe("frånvaro i attesten", () => {
  it("visar en semesterdag som frånvaro med typ, klockslag och timmar, inte som ingen stämpling", () => {
    const view = attestAbsenceView({ status: "flagged", computed: { model: "delar", ...sched, clocked_minutes: 0, parts: [missed] } }, semester());
    expect(view.text).toBe("Semester · 08:00–16:30 · 8 h enligt schema");
    expect(view.coverage).toBe("hel");
    expect(view.approve).toBe("del");
    expect(view.flag).toBeNull();
  });

  it("erbjuder aldrig schematid för en avvikelse som frånvaron förklarar", () => {
    const view = attestAbsenceView({ status: "flagged", computed: { model: "delar", ...sched, clocked_minutes: 0, parts: [missed] } }, semester());
    expect(absenceBlocksSchema(view, "missat_pass")).toBe(true);
    expect(absenceBlocksSchema(null, "missat_pass")).toBe(false);
  });

  it("del av dag: förmiddagens frånvaro förklarar sen instämpling men inte tidig utstämpling", () => {
    const view = attestAbsenceView(
      { status: "flagged", computed: { model: "delar", ...sched, clocked_minutes: 240, first_in: "2026-12-18T11:00:00Z", eff_in: "2026-12-18T11:00:00Z", eff_out: "2026-12-18T15:30:00Z", parts: [{ kind: "sen_in", minutes: 240 }] } },
      semester({ end: "12:00:00", hours: 4 }),
    );
    expect(view.coverage).toBe("del");
    expect(view.text).toBe("Semester · 08:00–12:00 · 4 h enligt schema");
    expect(absenceBlocksSchema(view, "sen_in")).toBe(true);
    expect(absenceBlocksSchema(view, "tidig_ut")).toBe(false);
    expect(view.approve).toBeNull();
    expect(view.flag).toBeNull();
  });

  it("flaggar stämpling på semesterdag även när raden är auto-godkänd", () => {
    const view = attestAbsenceView(
      { status: "auto_approved", computed: { model: "delar", ...sched, clocked_minutes: 480, first_in: "2026-12-18T07:00:00Z", eff_in: "2026-12-18T07:00:00Z", eff_out: "2026-12-18T15:30:00Z", parts: [] } },
      semester(),
    );
    expect(view.flag).toBe("Stämplad på semesterdag");
    expect(view.approve).toBeNull();
  });

  it("flaggar del av dag bara när stämplingen ligger inne i frånvarotiden", () => {
    const row = (effIn: string) => ({ status: "flagged", computed: { model: "delar", ...sched, clocked_minutes: 300, first_in: effIn, eff_in: effIn, eff_out: "2026-12-18T15:30:00Z", parts: [] } });
    expect(attestAbsenceView(row("2026-12-18T10:00:00Z"), semester({ end: "12:00:00" })).flag).toBe("Stämplad på semesterdag");
    expect(attestAbsenceView(row("2026-12-18T10:55:00Z"), semester({ end: "12:00:00" })).flag).toBeNull();
  });

  it("redan attesterad dag får ingen ny Godkänn", () => {
    const view = attestAbsenceView({ status: "approved", computed: { model: "delar", ...sched, clocked_minutes: 0, parts: [missed] }, part_decisions: { missat_pass: { decision: "stamplad" } } }, semester());
    expect(view.approve).toBeNull();
  });

  it("gammal frånvarodag utan klockslag visar tid saknas och hittar inte på tider", () => {
    const view = attestAbsenceView({ status: "flagged", computed: { ...sched, clocked_minutes: 0 } }, semester({ start: null, end: null, hours: null }));
    expect(view.text).toBe("Semester · tid saknas · 8 h enligt schema");
    expect(view.approve).toBe("dag");
  });

  const data = {
    types: [{ id: "t-sem", code: "semester", name: "Semester", is_sick: false }, { id: "t-vab", code: "vab", name: "VAB", is_sick: false }],
    requests: [
      { id: "r1", employee_id: "e1", absence_type_id: "t-sem", start_date: "2026-12-18", end_date: "2026-12-18", extent_pct: 100, status: "approved" },
      { id: "r2", employee_id: "e2", absence_type_id: "t-vab", start_date: "2026-12-18", end_date: "2026-12-18", extent_pct: 100, status: "pending" },
    ],
    days: [
      { request_id: "r1", employee_id: "e1", date: "2026-12-18", extent_pct: 100, hours: 8, shift_id: null, start_time: "08:00:00", end_time: "16:30:00" },
      { request_id: "r2", employee_id: "e2", date: "2026-12-18", extent_pct: 100, hours: 8, shift_id: null, start_time: "08:00:00", end_time: "16:30:00" },
    ],
    sickPeriods: [{ employee_id: "e3", first_day: "2026-12-17", last_day: null }],
    from: "2026-12-16", to: "2026-12-31", today: "2026-12-19",
  };

  it("tar bara med godkänd frånvaro, och sjukperiod utan dagrad fram till i dag", () => {
    const index = attestAbsenceIndex({ ...data, showReason: true });
    expect(attestAbsenceOf(index, { employee_id: "e1", date: "2026-12-18" })?.label).toBe("Semester");
    expect(attestAbsenceOf(index, { employee_id: "e2", date: "2026-12-18" })).toBeNull();
    expect(attestAbsenceOf(index, { employee_id: "e3", date: "2026-12-18" })?.label).toBe("Sjuk");
    expect(attestAbsenceOf(index, { employee_id: "e3", date: "2026-12-20" })).toBeNull();
  });

  it("döljer anledningen för den som inte är admin eller HR", () => {
    const index = attestAbsenceIndex({ ...data, showReason: false });
    const absence = attestAbsenceOf(index, { employee_id: "e1", date: "2026-12-18" })!;
    expect(absence.label).toBe("Frånvaro");
    const view = attestAbsenceView({ status: "auto_approved", computed: { ...sched, clocked_minutes: 480, first_in: "x" } }, absence);
    expect(view.text).toBe("Frånvaro · 08:00–16:30 · 8 h enligt schema");
    expect(view.flag).toBe("Stämplad på frånvarodag");
  });
});
