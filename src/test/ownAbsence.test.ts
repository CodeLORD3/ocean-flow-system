import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ tables: {} as Record<string, unknown[][]>, calls: [] as unknown[][] }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: (table: string) => {
    mock.calls.push(["from", table]);
    const chain: Record<string, unknown> = {};
    for (const method of ["select", "in", "eq", "neq", "gte", "lte", "or", "order"]) chain[method] = (...args: unknown[]) => {
      mock.calls.push([table, method, ...args]); return chain;
    };
    chain.range = async () => ({ data: mock.tables[table]?.shift() ?? [], error: null });
    return chain;
  },
} }));
vi.mock("@/contexts/StaffAuthContext", () => ({ useStaffAuth: () => ({ user: null }) }));
import { readOwnAbsence } from "@/hooks/useOwnAbsence";
import { ownAbsenceByDate, ownAbsenceText, shiftStruckByAbsence, type OwnAbsenceRequestRow } from "@/lib/ownAbsence";

const ME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const types = [
  ["sjuk", "Sjuk", true], ["vab", "VAB", false], ["semester", "Semester", false], ["tjanstledig", "Tjänstledig", false],
  ["foraldraledig", "Föräldraledig", false], ["permission", "Permission", false],
].map(([code, name, is_sick]) => ({ id: `type-${code}`, code: code as string, name: name as string, is_sick: is_sick as boolean }));
const request = (over: Partial<OwnAbsenceRequestRow> & { type?: string }): OwnAbsenceRequestRow => ({
  id: "r1", employee_id: ME, absence_type_id: `type-${over.type ?? "sjuk"}`, start_date: "2026-12-10", end_date: "2026-12-10",
  extent_pct: 100, basis: "enligt_schema", status: "approved", ...over,
});
const build = (requests: OwnAbsenceRequestRow[], days: Parameters<typeof ownAbsenceByDate>[0]["days"] = [], from = "2026-11-01", to = "2026-12-31") =>
  ownAbsenceByDate({ employeeIds: [ME], requests, days, types, from, to, today: "2026-12-15" });

beforeEach(() => { mock.tables = {}; mock.calls = []; });

describe("Egen frånvaro i det egna schemat", () => {
  it("visar systemets typer med svenska namn", () => {
    const marks = build(types.map((type, index) => request({ id: `r${index}`, type: type.code, start_date: `2026-12-0${index + 1}`, end_date: `2026-12-0${index + 1}` })));
    expect([...marks.values()].flat().map((mark) => mark.label)).toEqual(["Sjuk", "VAB", "Semester", "Tjänstledig", "Föräldraledig", "Permission"]);
  });
  it("okänd typ blir Övrig frånvaro", () => {
    expect(build([request({ absence_type_id: "saknas" })]).get("2026-12-10")?.[0].label).toBe("Övrig frånvaro");
  });
  it("godkänd sjukdag hela dagen stryker passet och heter Sjuk", () => {
    const marks = build([request({})]).get("2026-12-10") ?? [];
    expect(marks).toHaveLength(1);
    expect(marks[0]).toMatchObject({ label: "Sjuk", isSick: true, statusLabel: "Godkänd", part: null, strikesShift: true });
    expect(shiftStruckByAbsence(marks)).toBe(true);
  });
  it("halvdag visas som del av dag och stryker inte passet", () => {
    const mark = build([request({ type: "vab", extent_pct: 50, basis: "halvdag" })]).get("2026-12-10")![0];
    expect(ownAbsenceText(mark)).toBe("VAB · Halvdag");
    expect(mark.strikesShift).toBe(false);
    expect(ownAbsenceText(build([request({ extent_pct: 25, basis: "egen" })]).get("2026-12-10")![0])).toBe("Sjuk · Del av dag 25 %");
  });
  it("väntande och nekad visar status utan att stryka passet", () => {
    const pending = build([request({ type: "semester", status: "pending" })]).get("2026-12-10")!;
    expect(pending[0]).toMatchObject({ statusLabel: "Väntar på godkännande", strikesShift: false });
    const rejected = build([request({ type: "semester", status: "rejected" })]).get("2026-12-10")!;
    expect(rejected[0]).toMatchObject({ statusLabel: "Nekad", strikesShift: false });
    expect(shiftStruckByAbsence(undefined)).toBe(false);
  });
  it("avbruten frånvaro visas inte", () => {
    expect(build([request({ status: "cancelled" })]).size).toBe(0);
  });
  it("visar föregående månad och planerad frånvaro, klippt till perioden", () => {
    const marks = build([
      request({ id: "past", type: "semester", start_date: "2026-10-30", end_date: "2026-11-02" }),
      request({ id: "future", type: "semester", start_date: "2026-12-30", end_date: "2027-01-03" }),
    ]);
    expect([...marks.keys()].sort()).toEqual(["2026-11-01", "2026-11-02", "2026-12-30", "2026-12-31"]);
  });
  it("pågående sjukperiod utan slutdatum visas till och med i dag", () => {
    const marks = build([request({ start_date: "2026-12-13", end_date: null })]);
    expect([...marks.keys()]).toEqual(["2026-12-13", "2026-12-14", "2026-12-15"]);
  });
  it("registrerade dagrader går före datumintervallet", () => {
    const marks = build(
      [request({ type: "semester", start_date: "2026-12-07", end_date: "2026-12-09" })],
      [{ request_id: "r1", employee_id: ME, date: "2026-12-08", extent_pct: 50, hours: 4, shift_id: null }],
    );
    expect([...marks.keys()]).toEqual(["2026-12-08"]);
    expect(marks.get("2026-12-08")![0].part).toBe("Halvdag");
  });
});

describe("Integritet: bara egen frånvaro", () => {
  it("en annan persons frånvaro släpps aldrig igenom, även om raden skulle läsas", () => {
    const marks = build(
      [request({ id: "theirs", employee_id: OTHER }), request({ id: "mine", start_date: "2026-12-11", end_date: "2026-12-11" })],
      [{ request_id: "mine", employee_id: OTHER, date: "2026-12-12", extent_pct: 100, hours: 8, shift_id: null }],
    );
    expect([...marks.keys()]).toEqual(["2026-12-11"]);
    expect(marks.get("2026-12-11")![0].requestId).toBe("mine");
  });
  it("läser inget alls utan egen personalkoppling", async () => {
    expect(await readOwnAbsence([], "2026-11-01", "2026-12-31")).toEqual({ requests: [], days: [], types: [] });
    expect(mock.calls).toHaveLength(0);
  });
  it("filtrerar alltid på egna anställnings-id och läser inga andra personer", async () => {
    mock.tables = { absence_requests: [[request({})]], absence_days: [[]], absence_types: [types] };
    const data = await readOwnAbsence([ME], "2026-11-01", "2026-12-31");
    expect(data.requests).toHaveLength(1);
    expect(mock.calls).toContainEqual(["absence_requests", "in", "employee_id", [ME]]);
    expect(mock.calls).toContainEqual(["absence_days", "in", "employee_id", [ME]]);
    expect(mock.calls).toContainEqual(["absence_requests", "neq", "status", "cancelled"]);
    expect(mock.calls.filter((call) => call[0] === "from").map((call) => call[1])).toEqual(["absence_requests", "absence_days", "absence_types"]);
  });
  it("kollegakortet och chefsvyn hämtar aldrig frånvaroanledning via den egna vyn", () => {
    for (const file of ["src/components/staff/ShiftColleagues.tsx", "src/lib/shiftColleagues.ts", "src/hooks/useShiftColleagues.ts"]) {
      expect(readFileSync(file, "utf8")).not.toMatch(/absence|frånvar|ownAbsence|sjuk/i);
    }
    const staffSchedule = readFileSync("src/pages/StaffSchedule.tsx", "utf8");
    expect(staffSchedule).not.toMatch(/showAbsence|useOwnAbsence/);
  });
});
