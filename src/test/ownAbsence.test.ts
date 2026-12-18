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
import { readOwnAbsence, readOwnCancelledShifts } from "@/hooks/useOwnAbsence";
import { readAbsenceRows, readCompBalances } from "@/hooks/absenceRead";
import {
  absenceSummary, cancelledShiftsOnAbsenceDays, formatAbsenceNumber, formatCompHours,
  ownAbsenceByDate, ownAbsenceText, shiftStruckByAbsence, type OwnAbsenceRequestRow,
} from "@/lib/ownAbsence";

const ME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const types = [
  ["sjuk", "Sjuk", true], ["vab", "VAB", false], ["semester", "Semester", false], ["tjanstledig", "Tjänstledig", false],
  ["foraldraledig", "Föräldraledig", false], ["permission", "Permission", false], ["komp", "Kompledighet", false],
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
    const marks = build(types.filter((type) => type.code !== "komp").map((type, index) => request({ id: `r${index}`, type: type.code, start_date: `2026-12-0${index + 1}`, end_date: `2026-12-0${index + 1}` })));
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
    expect(ownAbsenceText(mark)).toBe("VAB · Halvdag · tid saknas");
    expect(mark.strikesShift).toBe(false);
    expect(ownAbsenceText(build([request({ extent_pct: 25, basis: "egen" })]).get("2026-12-10")![0])).toBe("Sjuk · Del av dag 25 % · tid saknas");
  });
  it("visar dagens klockslag, och tid saknas när inget är registrerat", () => {
    const day = { request_id: "r1", employee_id: ME, date: "2026-12-10", extent_pct: 100, hours: 8, shift_id: "s1", start_time: "08:00:00", end_time: "16:30:00" };
    const mark = build([request({})], [day]).get("2026-12-10")![0];
    expect(mark.time).toBe("08:00–16:30");
    expect(ownAbsenceText(mark)).toBe("Sjuk · 08:00–16:30");
    expect(build([request({})], [{ ...day, start_time: null, end_time: null }]).get("2026-12-10")![0].time).toBe("tid saknas");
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

describe("Sammanställning av godkänd frånvaro", () => {
  const day = (request_id: string, date: string, extent_pct = 100, hours: number | null = null, employee_id = ME) => ({ request_id, employee_id, date, extent_pct, hours, shift_id: null });
  const summary = (requests: OwnAbsenceRequestRow[], days: ReturnType<typeof day>[], month = 12, employeeIds = [ME]) =>
    absenceSummary({ employeeIds, requests, days, types, year: 2026, month, today: "2026-12-15" });

  it("räknar sjukdagar och semesterdagar för år och vald månad, halvdag som 0,5", () => {
    const result = summary([
      request({ id: "s1", start_date: "2026-10-08", end_date: "2026-10-08", extent_pct: 50 }),
      request({ id: "s2", start_date: "2026-12-03", end_date: "2026-12-03" }),
      request({ id: "v1", type: "semester", start_date: "2026-11-27", end_date: "2026-12-01" }),
    ], [day("s1", "2026-10-08", 50), day("s2", "2026-12-03"), ...["2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01"].map((date) => day("v1", date))]);
    expect(result.sick).toEqual({ month: 1, year: 1.5 });
    expect(result.vacation).toEqual({ month: 1, year: 5 });
    expect(formatAbsenceNumber(result.sick.year)).toBe("1,5");
  });
  it("räknar bara godkänd frånvaro", () => {
    const result = summary([
      request({ id: "p", type: "semester", status: "pending" }), request({ id: "n", type: "semester", status: "rejected" }),
      request({ id: "c", type: "semester", status: "cancelled" }),
    ], [day("n", "2026-12-10")]);
    expect(result.vacation).toEqual({ month: 0, year: 0 });
    expect(result.rows).toHaveLength(0);
  });
  it("visar övriga typer och uttagen kompledighet i timmar", () => {
    const result = summary([
      request({ id: "vab", type: "vab", start_date: "2026-10-20", end_date: "2026-10-20" }),
      request({ id: "komp", type: "komp", start_date: "2026-12-04", end_date: "2026-12-04" }),
    ], [day("vab", "2026-10-20", 100, 5.5), day("komp", "2026-12-04", 100, 8)]);
    expect(result.others.map((row) => [row.label, row.daysYear, row.hoursYear])).toEqual([["VAB", 1, 5.5]]);
    expect(result.comp).toEqual({ daysMonth: 1, daysYear: 1, hoursMonth: 8, hoursYear: 8 });
    expect(formatCompHours(750)).toBe("12,5 h");
  });
  it("samma typ och dag registrerad två gånger räknas en gång", () => {
    const result = summary([
      request({ id: "a", type: "vab", start_date: "2026-10-20", end_date: "2026-10-20" }),
      request({ id: "b", type: "vab", start_date: "2026-10-20", end_date: "2026-10-20" }),
    ], [day("a", "2026-10-20", 100, 5.5), day("b", "2026-10-20", 100, 5.5)]);
    expect(result.others[0]).toMatchObject({ daysYear: 1, hoursYear: 5.5 });
  });
  it("räknar aldrig in en annan persons dagar", () => {
    const requests = [request({ id: "mine" }), request({ id: "theirs", employee_id: OTHER })];
    const days = [day("mine", "2026-12-10"), day("theirs", "2026-12-10", 100, null, OTHER), day("theirs", "2026-12-11", 100, null, OTHER)];
    expect(summary(requests, days).sick.year).toBe(1);
    expect(summary(requests, days, 12, [OTHER]).sick.year).toBe(2);
  });
});

describe("Egna avbokade pass", () => {
  it("visas bara på dagar med godkänd egen frånvaro", () => {
    const marks = build([request({ start_date: "2026-12-10", end_date: "2026-12-10" }), request({ id: "p", type: "semester", status: "pending", start_date: "2026-12-11", end_date: "2026-12-11" })]);
    const shifts = ["2026-12-10", "2026-12-11", "2026-12-12"].map((date) => ({ id: date, date, start_time: "09:00:00" }));
    expect([...cancelledShiftsOnAbsenceDays(shifts, marks).keys()]).toEqual(["2026-12-10"]);
  });
  it("läses bara för egna anställnings-id och bara med status avbokad", async () => {
    expect(await readOwnCancelledShifts([], "2026-12-01", "2026-12-31")).toEqual([]);
    expect(mock.calls).toHaveLength(0);
    mock.tables = { shifts: [[{ id: "s", employee_id: ME, date: "2026-12-10", start_time: "09:00:00", end_time: "15:00:00", status: "cancelled", stores: { name: "Amhult" } }]] };
    const rows = await readOwnCancelledShifts([ME], "2026-12-01", "2026-12-31");
    expect(rows[0].store_name).toBe("Amhult");
    expect(mock.calls).toContainEqual(["shifts", "in", "employee_id", [ME]]);
    expect(mock.calls).toContainEqual(["shifts", "eq", "status", "cancelled"]);
  });
  it("läsregeln i databasen gäller bara egna avbokade pass och bara läsning", () => {
    const sql = readFileSync("drizzle/migrations/0145_shifts_read_own_cancelled.sql", "utf8");
    expect(sql).toMatch(/FOR SELECT TO authenticated/);
    expect(sql).toMatch(/status = 'cancelled' AND employee_id IN \(SELECT public\.my_employee_ids\(\)\)/);
    expect(sql).not.toMatch(/FOR (ALL|INSERT|UPDATE|DELETE)/);
  });
});

describe("Adminöversikt och egen vy hålls isär", () => {
  it("egen läsning filtrerar alltid på person, även komp", async () => {
    mock.tables = { comp_balances: [[{ employee_id: ME, balance_minutes: 120 }]] };
    expect(await readCompBalances([])).toEqual([]);
    expect(await readCompBalances([ME])).toHaveLength(1);
    expect(mock.calls).toContainEqual(["comp_balances", "in", "employee_id", [ME]]);
  });
  it("adminläsningen lägger inget personfilter, databasens läsregler avgör", async () => {
    mock.tables = { absence_requests: [[request({}), request({ id: "r2", employee_id: OTHER })]], absence_days: [[]], absence_types: [types] };
    const data = await readAbsenceRows(null, "2026-01-01", "2026-12-31");
    expect(data.requests).toHaveLength(2);
    expect(mock.calls.filter((call) => call[1] === "in" && call[2] === "employee_id")).toHaveLength(0);
  });
  it("adminöversikten nås bara från frånvarosidan bakom serverkontrollerad adminbehörighet", () => {
    const page = readFileSync("src/pages/HRControlCenter.tsx", "utf8");
    expect(page).toMatch(/canSeeAllAbsence = isHrAdmin && serverHrAdmin === true/);
    expect(page.match(/<AbsenceAdminOverview \/>/g)).toHaveLength(1);
    expect(page).toMatch(/\{canSeeAllAbsence && <TabsContent value="persons"/);
    for (const file of ["src/pages/MyShifts.tsx", "src/pages/PersonalHub.tsx", "src/components/staff/OwnPublishedShifts.tsx", "src/components/staff/OwnAbsenceSummary.tsx", "src/hooks/useOwnAbsence.ts"]) {
      expect(readFileSync(file, "utf8")).not.toMatch(/useAbsenceAdmin|AbsenceAdminOverview|readAbsenceRows\(null/);
    }
  });
});
