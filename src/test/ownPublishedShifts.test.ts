import { beforeEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ pages: [] as Record<string, unknown>[][], calls: [] as unknown[][] }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: (table: string) => {
    mock.calls.push(["from", table]);
    const chain: Record<string, unknown> = {};
    for (const method of ["select", "in", "eq", "gte", "lte", "order"]) chain[method] = (...args: unknown[]) => {
      mock.calls.push([method, ...args]); return chain;
    };
    chain.range = async (...args: unknown[]) => {
      mock.calls.push(["range", ...args]); return { data: mock.pages.shift() ?? [], error: null };
    };
    return chain;
  },
} }));
vi.mock("@/contexts/StaffAuthContext", () => ({ useStaffAuth: () => ({ user: null }) }));
import { ownShiftCalendarEntries, ownShiftsOutsideStore, readOwnPublishedShifts } from "@/hooks/useOwnPublishedShifts";
import { todayColleagueGroups } from "@/lib/shiftColleagues";

const EMPLOYEE = "d5e99ad7-2f5e-4866-a6c8-8198402de426";
const SARO = "9ca4f9de-5a14-4bdf-90e7-b22246d41f55";
const AMHULT = "1426d0bb-dd09-46be-9d11-bc96d203eede";
// Dates/times read from Edvin's published December shifts, 8 December 2026.
const realDecember = [
  ["02", SARO, "12:00", "18:30"], ["03", AMHULT, "09:00", "17:00"],
  ["04", AMHULT, "15:00", "19:00"], ["05", AMHULT, "09:00", "12:00"],
  ["08", AMHULT, "13:00", "18:30"], ["09", SARO, "09:00", "18:30"],
  ["10", SARO, "10:00", "17:00"], ["11", AMHULT, "11:00", "19:00"],
  ["15", AMHULT, "09:30", "18:30"], ["16", AMHULT, "09:30", "18:30"],
  ["17", AMHULT, "09:30", "19:00"], ["18", AMHULT, "09:00", "19:00"],
  ["19", AMHULT, "09:00", "17:30"], ["20", AMHULT, "09:00", "17:30"],
  ["21", SARO, "09:00", "18:30"], ["22", SARO, "12:00", "18:30"],
  ["23", SARO, "12:00", "18:30"], ["30", SARO, "12:00", "18:30"],
].map(([day, store, start, end]) => ({
  id: `edvin-${day}`, employee_id: EMPLOYEE, date: `2026-12-${day}`, store_id: store,
  start_time: start, end_time: end, status: "published", note: null,
  stores: { name: store === SARO ? "Fiskskaldjur Särö Centrum" : "Fiskskaldjur Amhult" },
}));

beforeEach(() => { mock.pages = []; mock.calls = []; });

describe("Egna publicerade pass oberoende av hemmabutik", () => {
  it("hämtar Edvins 11 Amhult och 4 Särö till 21 december utan butiksfilter", async () => {
    mock.pages = [realDecember.filter(shift => shift.date <= "2026-12-21")];
    const rows = await readOwnPublishedShifts([EMPLOYEE], "2026-12-01", "2026-12-21");
    expect(rows).toHaveLength(15);
    expect(rows.filter(row => row.store_id === AMHULT)).toHaveLength(11);
    expect(rows.filter(row => row.store_id === SARO)).toHaveLength(4);
    expect(mock.calls).toContainEqual(["in", "employee_id", [EMPLOYEE]]);
    expect(mock.calls).toContainEqual(["eq", "status", "published"]);
    expect(mock.calls.filter(call => call[0] === "eq" && call[1] === "store_id")).toHaveLength(0);
    expect(rows.find(row => row.date === "2026-12-08")?.store_name).toBe("Fiskskaldjur Amhult");
  });
  it("behåller alla 18 aktuella decemberpass och visar 11 utanför vald Särö", async () => {
    mock.pages = [realDecember];
    const rows = await readOwnPublishedShifts([EMPLOYEE], "2026-12-01", "2026-12-31");
    expect(rows).toHaveLength(18);
    expect(ownShiftsOutsideStore(rows, SARO)).toHaveLength(11);
    expect(ownShiftsOutsideStore(rows, AMHULT)).toHaveLength(7);
    expect(ownShiftsOutsideStore(rows, null)).toHaveLength(18);
  });
  it("kalendern visar Amhultspasset 8 december med butik och klockslag", async () => {
    mock.pages = [realDecember];
    const entries = ownShiftCalendarEntries(await readOwnPublishedShifts([EMPLOYEE], "2026-12-01", "2026-12-31"));
    expect(entries.filter(([date]) => date === "2026-12-08")).toEqual([["2026-12-08", {
      key: "shift:edvin-08", kind: "shift", name: "Du", label: "13:00–18:30 · Fiskskaldjur Amhult", note: null, pending: false,
    }]]);
  });
  it("läser ingen persons pass utan kopplade employee-id", async () => {
    expect(await readOwnPublishedShifts([], "2026-12-01", "2026-12-31")).toEqual([]);
    expect(mock.calls).toEqual([]);
  });
  it("läser nästa sida med stabil ordning utan att tappa pass", async () => {
    mock.pages = [Array.from({ length: 500 }, (_, i) => ({ ...realDecember[0], id: `pass-${i}` })), [{ ...realDecember[1], id: "pass-500" }]];
    expect(await readOwnPublishedShifts([EMPLOYEE], "2026-12-01", "2026-12-31")).toHaveLength(501);
    expect(mock.calls).toContainEqual(["range", 500, 999]);
    expect(mock.calls).toContainEqual(["order", "id"]);
  });
  it("dagens kollegor följer Amhultspasset, inte huvudbutiken Särö", () => {
    const row = { work_date: "2026-12-08", store_id: AMHULT, store_name: "Fiskskaldjur Amhult", name: "Edvin Schönberg", start_time: "13:00", end_time: "18:30", shift_type: "Pass", is_self: true };
    const groups = todayColleagueGroups([row, { ...row, name: "Kollega", is_self: false }, { ...row, store_id: SARO, store_name: "Fiskskaldjur Särö Centrum", is_self: false }], "2026-12-08");
    expect(groups).toHaveLength(1);
    expect(groups[0].storeId).toBe(AMHULT);
    expect(groups[0].rows).toHaveLength(2);
  });
});