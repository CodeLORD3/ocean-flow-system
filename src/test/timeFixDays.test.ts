import { describe, expect, it } from "vitest";
import { dayWorkplace, daysInMonth, fixDayFlags, personNameOrder, workplaceFixRows, type FixDayData } from "@/lib/timeFixDays";
import type { TimeEntry } from "@/hooks/useClock";
const day = "2026-12-03";
const now = new Date("2026-12-04T09:45:00Z");
const shift = { id: "pass", start_time: "09:00", end_time: "12:00", break_minutes: 0, store_id: "butik-b" };
const entry = (type: TimeEntry["type"], time: string, store_id = "butik-a") => ({ id: type, type, occurred_at: `${day}T${time}:00+01:00`, store_id }) as TimeEntry;
const data = (entries: TimeEntry[]): FixDayData => ({ entries, shifts: [shift], work: { minutes: 180, break: 0 } });
describe("Personens dagar", () => {
  it("markerar ett passerat pass utan stämpling som saknar in och ut", () => {
    expect(fixDayFlags(data([]), day, now)).toEqual(["Saknar in", "Saknar ut"]);
  });
  it("markerar saknad utstämpling", () => {
    expect(fixDayFlags(data([entry("in", "09:00")]), day, now)).toContain("Saknar ut");
  });
  it("markerar saknad instämpling även när Ut finns", () => {
    expect(fixDayFlags(data([entry("ut", "12:00")]), day, now)).toContain("Saknar in");
  });
  it("markerar skillnad mot passet men inte ett matchande pass", () => {
    expect(fixDayFlags(data([entry("in", "09:00"), entry("ut", "12:00")]), day, now)).toEqual([]);
    expect(fixDayFlags(data([entry("in", "10:00"), entry("ut", "12:00")]), day, now)).toContain("Avvikelse mot schema");
  });
  it("markerar inte kommande ostämplade pass som saknade", () => {
    expect(fixDayFlags(data([]), "2026-12-05", now)).toEqual([]);
  });
  it("väljer dagens stämplingsbutik före schemabutiken och aldrig personens gamla butiksförval", () => {
    expect(dayWorkplace([entry("in", "09:00")], shift, "gammal-butik")).toBe("butik-a");
    expect(dayWorkplace([], shift, "gammal-butik")).toBe("butik-b");
    expect(dayWorkplace([], undefined)).toBe("");
  });
  it("samlar och sorterar olika butikers personer på namn", () => {
    expect([{ employee_name: "Örjan Andersson", store: "A" }, { employee_name: "Anna Svensson", store: "B" }].sort(personNameOrder).map((r) => r.store)).toEqual(["B", "A"]);
  });
  it("visar hela månadens dagar inklusive skottår", () => {
    expect(daysInMonth("2026-12")).toHaveLength(31);
    expect(daysInMonth("2028-02").at(-1)).toBe("2028-02-29");
  });
  it("butiksbyte använder append-only för valt pass och behåller andra pass", () => {
    const segment = [entry("in", "09:00"), entry("ut", "12:00")];
    const rows = [...segment, { ...entry("in", "15:00"), id: "annat-pass" }];
    expect(workplaceFixRows(rows, segment, "butik-b").rows.map((r) => r.id)).toEqual([undefined, undefined, "annat-pass"]);
    expect(workplaceFixRows(rows, segment, "butik-a").rows.map((r) => r.id)).toEqual(["in", "ut", "annat-pass"]);
    expect(segment[0].store_id).toBe("butik-a");
  });
});