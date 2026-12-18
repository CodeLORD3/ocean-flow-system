import { describe, expect, it } from "vitest";
import {
  ABSENCE_TIME_MISSING, absenceNoteDetail, absenceNoteTime, absenceDatesInRange, absenceHoursFromTimes, absenceLineText, absenceShiftFor,
  absenceTimeText, absenceTimesRequired, absenceTimesSummary, absenceTimesValid,
} from "@/lib/absenceTime";

const shift = { date: "2026-12-09", start_time: "08:00:00", end_time: "16:30:00", break_minutes: 30 };

describe("klockslag på frånvaro", () => {
  it("visar datumets klockslag, eller tid saknas när inget är registrerat", () => {
    expect(absenceTimeText("08:00:00", "16:30:00")).toBe("08:00–16:30");
    expect(absenceTimeText(null, null)).toBe(ABSENCE_TIME_MISSING);
    expect(absenceTimeText("08:00", null)).toBe("tid saknas");
  });

  it("kräver både starttid och sluttid, och de får inte vara lika", () => {
    expect(absenceTimesValid("08:00", "16:30")).toBe(true);
    expect(absenceTimesValid("", "16:30")).toBe(false);
    expect(absenceTimesValid("08:00", "")).toBe(false);
    expect(absenceTimesValid("08:00", "08:00")).toBe(false);
    expect(absenceTimesValid("22:00", "06:00")).toBe(true);
  });

  it("förifyller från dagens första pass", () => {
    const late = { ...shift, start_time: "17:00:00", end_time: "21:00:00" };
    expect(absenceShiftFor([late, shift], "2026-12-09")).toBe(shift);
    expect(absenceShiftFor([shift], "2026-12-10")).toBeNull();
  });

  it("kräver tider när någon dag i perioden saknar pass", () => {
    expect(absenceTimesRequired("2026-12-09", null, new Set(["2026-12-09"]))).toBe(false);
    expect(absenceTimesRequired("2026-12-09", "2026-12-10", new Set(["2026-12-09"]))).toBe(true);
    expect(absenceTimesRequired("2026-12-09", null, new Set())).toBe(true);
    expect(absenceDatesInRange("2026-12-30", "2027-01-02")).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  });

  it("räknar timmar från tiderna minus rast enligt passet", () => {
    expect(absenceHoursFromTimes("08:00", "16:30", shift)).toBe(8);
    expect(absenceHoursFromTimes("08:00", "16:30", shift, 50)).toBe(4);
    // Förmiddag: rasten mitt i passet (12:00–12:30) berörs inte.
    expect(absenceHoursFromTimes("08:00", "12:00", shift)).toBe(4);
    // Eftermiddag från 12:00: hela rasten ligger i frånvaron.
    expect(absenceHoursFromTimes("12:00", "16:30", shift)).toBe(4);
    // Tid utanför passet räknas inte.
    expect(absenceHoursFromTimes("07:00", "10:00", shift)).toBe(2);
    expect(absenceHoursFromTimes("17:00", "18:00", shift)).toBeNull();
  });

  it("sparar inga timmar för dag utan pass", () => {
    expect(absenceHoursFromTimes("08:00", "16:30", null)).toBeNull();
  });

  it("räknar nattpass över midnatt", () => {
    const night = { start_time: "22:00", end_time: "06:00", break_minutes: 0 };
    expect(absenceHoursFromTimes("22:00", "06:00", night)).toBe(8);
    expect(absenceHoursFromTimes("02:00", "06:00", night)).toBe(4);
  });

  it("sammanfattar klockslag för flera dagar utan att hitta på tider", () => {
    expect(absenceTimesSummary([])).toBe("tid saknas");
    expect(absenceTimesSummary([{ date: "2026-12-09", start_time: "08:00:00", end_time: "16:30:00" }])).toBe("08:00–16:30");
    expect(absenceTimesSummary([
      { date: "2026-12-09", start_time: "08:00", end_time: "16:30" },
      { date: "2026-12-10", start_time: "08:00", end_time: "16:30" },
    ])).toBe("08:00–16:30 varje dag");
    expect(absenceTimesSummary([
      { date: "2026-12-10", start_time: null, end_time: null },
      { date: "2026-12-09", start_time: "08:00", end_time: "16:30" },
    ])).toBe("9 dec. 08:00–16:30, 10 dec. tid saknas");
    expect(absenceTimesSummary([{ date: "2026-12-09" }, { date: "2026-12-10" }])).toBe("tid saknas");
  });

  it("skriver löneunderlagets rad med datum och klockslag", () => {
    expect(absenceLineText("Sjuk", "2026-12-09", "08:00:00", "16:30:00", "8 h enligt schemat")).toBe("Sjuk 2026-12-09 08:00–16:30, 8 h enligt schemat");
    expect(absenceLineText("Semester", "2026-12-09", null, null)).toBe("Semester 2026-12-09 tid saknas");
    expect(absenceNoteDetail("Sjuk 2026-12-09 08:00–16:30, 8 h enligt schemat")).toBe("8 h enligt schemat");
    expect(absenceNoteDetail("Semester 2026-12-09 tid saknas")).toBe("");
    expect(absenceNoteDetail("8 h enligt frånvarodagen")).toBe("8 h enligt frånvarodagen");
    expect(absenceNoteTime("Sjuk 2026-12-09 08:00–16:30, 8 h enligt schemat")).toBe("08:00–16:30");
    expect(absenceNoteTime("Sjuk 2026-12-09 tid saknas, Inget pass schemalagt – 0 h")).toBe("tid saknas");
    expect(absenceNoteTime("8 h enligt schemat")).toBe("tid saknas");
  });
});
