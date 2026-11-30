import { describe, expect, it } from "vitest";
import { groupShiftColleagues, todayColleagueGroups, type ShiftColleague } from "./shiftColleagues";

const row = (overrides: Partial<ShiftColleague> = {}): ShiftColleague => ({ work_date: "2026-11-30", store_id: "eriksberg", store_name: "Eriksberg", name: "Anna Andersson", start_time: "09:00:00", end_time: "18:00:00", shift_type: "Butik", is_self: false, ...overrides });
describe("Kollegor vid publicerade pass", () => {
  it("håller olika datum och arbetsplatser åtskilda", () => {
    const groups = groupShiftColleagues([row(), row({ store_id: "saro", store_name: "Särö" }), row({ work_date: "2026-12-03" })]);
    expect(groups.map(group => [group.date, group.storeId, group.rows.length])).toEqual([["2026-11-30", "eriksberg", 1], ["2026-11-30", "saro", 1], ["2026-12-03", "eriksberg", 1]]);
  });
  it("sorterar kollegor efter starttid", () => {
    expect(groupShiftColleagues([row({ start_time: "12:00:00" }), row({ name: "Bo Berg", start_time: "08:00:00" })])[0]?.rows.map(person => person.start_time)).toEqual(["08:00:00", "12:00:00"]);
  });
  it("behåller egen markering och öppna pass", () => {
    const rows = groupShiftColleagues([row({ is_self: true }), row({ name: "Öppet pass" })])[0]?.rows;
    expect(rows?.find(person => person.name === "Anna Andersson")?.is_self).toBe(true);
    expect(rows?.find(person => person.name === "Öppet pass")?.is_self).toBe(false);
  });
  it("visar inget kort utan eget pass idag", () => {
    expect(todayColleagueGroups([row()], "2026-11-30")).toEqual([]);
  });
  it("visar inte nästa pass när det egna passet ligger en annan dag", () => {
    expect(todayColleagueGroups([row({ is_self: true, work_date: "2026-12-01" })], "2026-11-30")).toEqual([]);
  });
  it("visar bara dagens egna arbetsplatser", () => {
    const groups = todayColleagueGroups([row({ is_self: true }), row({ store_id: "saro", store_name: "Särö" })], "2026-11-30");
    expect(groups.map(group => group.storeId)).toEqual(["eriksberg"]);
  });
});