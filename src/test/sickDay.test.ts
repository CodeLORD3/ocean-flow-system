import { describe, expect, it } from "vitest";
import {
  shiftSickAction,
  shiftSickConfirmation,
  shiftFieldsChanged,
  sickDayConfirmation,
  sickDayExisting,
  sickDayHoursText,
  sickDayPeriodPreview,
  sickDayPeriodText,
} from "@/lib/sickDay";

describe("sjukanmälan en dag", () => {
  it("bekräftar med datum och timmar enligt schema, utan tankstreck", () => {
    const text = sickDayConfirmation("2026-12-18", 7.5);
    expect(text).toBe("Sjuk 18 december 2026: 7,5 h enligt schema");
    expect(text).not.toMatch(/[–—]/);
    expect(sickDayConfirmation("2026-12-18", null)).toBe("Sjuk 18 december 2026: inget pass schemalagt");
    expect(sickDayHoursText("8.00")).toBe("8 h enligt schema");
  });

  it("ger ny period med karens när inget finns före", () => {
    expect(sickDayPeriodPreview([], "2026-12-18")).toEqual({ kind: "new", karens: true });
  });

  it("kopplar två dagar i följd till samma period så karens dras en gång", () => {
    const periods = [{ first_day: "2026-12-17", last_day: "2026-12-17" }];
    expect(sickDayPeriodPreview(periods, "2026-12-18")).toEqual({ kind: "same", firstDay: "2026-12-17" });
    expect(sickDayPeriodText(sickDayPeriodPreview(periods, "2026-12-18"))).toContain("ingen ny karens");
  });

  it("kopplar även över månadsskifte och när dagen före registreras i efterhand", () => {
    expect(sickDayPeriodPreview([{ first_day: "2026-11-30", last_day: "2026-11-30" }], "2026-12-01").kind).toBe("same");
    expect(sickDayPeriodPreview([{ first_day: "2026-12-19", last_day: "2026-12-20" }], "2026-12-18").kind).toBe("same");
  });

  it("ger ingen ny karens vid återinsjuknande inom fem dagar men ny karens efter det", () => {
    const periods = [{ first_day: "2026-12-10", last_day: "2026-12-10" }];
    expect(sickDayPeriodPreview(periods, "2026-12-15")).toEqual({ kind: "new", karens: false });
    expect(sickDayPeriodPreview(periods, "2026-12-16")).toEqual({ kind: "new", karens: true });
  });

  it("stoppar när en pågående sjukperiod utan slutdatum finns, den ändras inte", () => {
    const preview = sickDayPeriodPreview([{ first_day: "2026-12-09", last_day: null }], "2026-12-18");
    expect(preview).toEqual({ kind: "open", firstDay: "2026-12-09" });
    expect(sickDayPeriodPreview([{ first_day: "2026-12-20", last_day: null }], "2026-12-18").kind).toBe("new");
  });

  it("låter bara en godkänd endagsanmälan ångras", () => {
    const sick = new Set(["sjuk"]);
    const base = { employee_id: "e1", absence_type_id: "sjuk", status: "approved" };
    const one = { ...base, id: "a", start_date: "2026-12-18", end_date: "2026-12-18" };
    const long = { ...base, id: "b", start_date: "2026-12-16", end_date: null };
    expect(sickDayExisting([one], sick, "e1", "2026-12-18")).toEqual({ request: one, undoable: true });
    expect(sickDayExisting([long], sick, "e1", "2026-12-18")?.undoable).toBe(false);
    expect(sickDayExisting([one], sick, "e1", "2026-12-19")).toBeNull();
    expect(sickDayExisting([one], sick, "e2", "2026-12-18")).toBeNull();
    expect(sickDayExisting([{ ...one, status: "cancelled" }], sick, "e1", "2026-12-18")).toBeNull();
    expect(sickDayExisting([{ ...one, absence_type_id: "semester" }], sick, "e1", "2026-12-18")).toBeNull();
  });

  it("passdialogen: Sjuk registrerar, annan skifttyp ångrar bara endagsanmälan", () => {
    expect(shiftSickAction(true, null)).toBe("register");
    expect(shiftSickAction(true, { undoable: true })).toBe("already");
    expect(shiftSickAction(false, { undoable: true })).toBe("undo");
    expect(shiftSickAction(false, { undoable: false })).toBe("locked");
    expect(shiftSickAction(false, null)).toBe("none");
  });

  it("passdialogen: bekräftar med datum, klockslag och timmar", () => {
    expect(shiftSickConfirmation("2026-12-18", "08:00–16:30", 8)).toBe("Sjuk 18 december 2026 08:00–16:30, 8 h");
    expect(shiftSickConfirmation("2026-12-18", "08:00–12:00", "3.75")).toBe("Sjuk 18 december 2026 08:00–12:00, 3,75 h");
    expect(shiftSickConfirmation("2026-12-18", "08:00–12:00", null)).toBe("Sjuk 18 december 2026 08:00–12:00, inget pass schemalagt");
  });

  it("passdialogen: orört pass sparas inte om när sjukvalet ångras", () => {
    const shift = { date: "2026-12-18", start_time: "08:00:00", end_time: "16:30:00", break_minutes: 30, shift_type_id: "a", employee_id: "e", note: null };
    expect(shiftFieldsChanged(shift, { ...shift, start_time: "08:00", note: "" })).toBe(false);
    expect(shiftFieldsChanged(shift, { ...shift, shift_type_id: "b" })).toBe(true);
    expect(shiftFieldsChanged(shift, { ...shift, end_time: "15:00" })).toBe(true);
  });
});
