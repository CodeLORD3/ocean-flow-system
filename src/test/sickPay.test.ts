import { describe, expect, it } from "vitest";
import {
  buildSickChains, sickChainSummary, sickDayInfo, sickPayrollLine, sickAttestStatus, sickAddDays, SICK_FK_LINE_TYPE,
  type SickPeriodRow,
} from "@/lib/sickPay";
import { sickAttestPosts, sickPeriodOverviews, type SickAttestData } from "@/lib/sickAttest";

const E = "anst";
const p = (id: string, first: string, last: string | null, cert = false): SickPeriodRow =>
  ({ id, employee_id: E, first_day: first, last_day: last, medical_cert_received_at: cert ? "2027-01-01T08:00:00Z" : null });

describe("sjuklönelagen i enheter", () => {
  it("en sjukdag: dag 1 med karens, sjuklön", () => {
    const chains = buildSickChains([p("a", "2027-01-11", "2027-01-11")], "2027-01-31");
    const info = sickDayInfo(chains, E, "2027-01-11")!;
    expect(info).toMatchObject({ dayNo: 1, karensDay: true, phase: "sjuklon", certRequired: false });
    expect(sickChainSummary(chains[0])).toMatchObject({ days: 1, karens: true, karensCount12m: 1, sickPayDays: 1, fkDays: 0, certFrom: null, fkDeadline: null });
    expect(sickDayInfo(chains, E, "2027-01-12")).toBeNull();
  });

  it("tre dagar i följd: en period, en karens på första dagen", () => {
    const chains = buildSickChains([p("a", "2027-01-11", "2027-01-13")], "2027-01-31");
    expect(chains).toHaveLength(1);
    expect(["2027-01-11", "2027-01-12", "2027-01-13"].map((d) => sickDayInfo(chains, E, d)!.karensDay)).toEqual([true, false, false]);
    expect(sickDayInfo(chains, E, "2027-01-13")!.dayNo).toBe(3);
  });

  it("återinsjuknande inom fem dagar: samma period, dagräkningen fortsätter, ingen ny karens", () => {
    const chains = buildSickChains([p("a", "2027-01-11", "2027-01-12"), p("b", "2027-01-17", "2027-01-18")], "2027-01-31");
    expect(chains).toHaveLength(1);
    expect(sickDayInfo(chains, E, "2027-01-17")).toMatchObject({ dayNo: 3, karensDay: false });
    expect(sickDayInfo(chains, E, "2027-01-14")).toBeNull();
    expect(sickChainSummary(chains[0])).toMatchObject({ firstDay: "2027-01-11", lastDay: "2027-01-18", days: 4, karensCount12m: 1 });
    const apart = buildSickChains([p("a", "2027-01-11", "2027-01-12"), p("b", "2027-01-18", "2027-01-18")], "2027-01-31");
    expect(apart).toHaveLength(2);
    expect(sickDayInfo(apart, E, "2027-01-18")).toMatchObject({ dayNo: 1, karensDay: true });
  });

  it("dag 8: läkarintyg krävs tills det är inlämnat", () => {
    const chains = buildSickChains([p("a", "2027-01-11", "2027-01-20")], "2027-01-31");
    expect(sickDayInfo(chains, E, "2027-01-17")!.certRequired).toBe(false);
    expect(sickDayInfo(chains, E, "2027-01-18")).toMatchObject({ dayNo: 8, certRequired: true });
    expect(sickChainSummary(chains[0]).certFrom).toBe("2027-01-18");
    expect(sickPayrollLine(sickDayInfo(chains, E, "2027-01-18"), "approved", "2027-01-18").detail).toContain("läkarintyg krävs från dag 8");
    const handed = buildSickChains([p("a", "2027-01-11", "2027-01-20", true)], "2027-01-31");
    expect(sickPayrollLine(sickDayInfo(handed, E, "2027-01-18"), "approved", "2027-01-18").detail).not.toContain("läkarintyg");
  });

  it("dag 15 och framåt: Försäkringskassan, ingen SJK-rad, anmälan senast sju dagar efter dag 14", () => {
    const chains = buildSickChains([p("a", "2027-01-04", null)], "2027-01-25");
    expect(sickPayrollLine(sickDayInfo(chains, E, "2027-01-17"), "approved", "2027-01-17")).toMatchObject({ include: true, lineType: "SJK" });
    const day15 = sickPayrollLine(sickDayInfo(chains, E, "2027-01-18"), "approved", "2027-01-18");
    expect(day15).toMatchObject({ include: true, lineType: SICK_FK_LINE_TYPE });
    expect(day15.detail).toContain("dag 15");
    expect(sickChainSummary(chains[0])).toMatchObject({ lastDay: null, days: 22, sickPayDays: 14, fkDays: 8, day14: "2027-01-17", fkDeadline: "2027-01-24" });
  });

  it("elfte sjukperioden på tolv månader: ingen karens, antalet visas", () => {
    const periods = Array.from({ length: 11 }, (_, i) => {
      const day = sickAddDays("2026-03-02", i * 21);
      return p(`p${i}`, day, day);
    });
    const chains = buildSickChains(periods, "2027-01-31");
    expect(chains.slice(0, 10).every((c) => c.karens)).toBe(true);
    expect(chains[10]).toMatchObject({ karens: false, karensCount12m: 10 });
    const info = sickDayInfo(chains, E, chains[10].firstDay)!;
    expect(info.karensDay).toBe(false);
    expect(sickPayrollLine(info, "approved", chains[10].firstDay).detail).toContain("ingen karens, 10 karensavdrag redan gjorda");
    const later = buildSickChains([...periods, p("sen", "2027-03-15", "2027-03-15")], "2027-03-31");
    expect(later[11].karens).toBe(true);
  });

  it("bara attesterade sjukdagar går till löneunderlaget, äldre dagar gäller som tidigare", () => {
    const chains = buildSickChains([p("a", "2027-01-11", "2027-01-11")], "2027-01-31");
    const info = sickDayInfo(chains, E, "2027-01-11");
    expect(sickPayrollLine(info, null, "2027-01-11").include).toBe(false);
    expect(sickPayrollLine(info, "rejected", "2027-01-11").include).toBe(false);
    expect(sickPayrollLine(info, "approved", "2027-01-11").include).toBe(true);
    expect(sickAttestStatus(null, "2026-12-17")).toBe("tidigare");
    expect(sickAttestStatus(null, "2026-12-18")).toBe("pending");
  });

  it("attestlistan: en post per sjukdag med klockslag, timmar, dagnummer och karens", () => {
    const data: SickAttestData = {
      today: "2027-01-31", can_decide: true,
      employees: [{ id: E, name: "Anna Andersson", is_self: false }],
      periods: [p("a", "2027-01-15", "2027-01-18")],
      days: [{ employee_id: E, date: "2027-01-15", hours: 4, start_time: "08:00:00", end_time: "12:00:00" }],
      shifts: [{ employee_id: E, date: "2027-01-18", start_time: "08:00:00", end_time: "16:30:00", break_minutes: 30 }],
      decisions: [{ employee_id: E, day: "2027-01-15", status: "approved", note: null, decided_by_name: "Caisa Carning", decided_at: "2027-01-16T08:00:00Z" }],
      protection: [],
    };
    const posts = sickAttestPosts(data, "2027-01-01");
    expect(posts.map((x) => x.day)).toEqual(["2027-01-15", "2027-01-18"]);
    expect(posts[0]).toMatchObject({ timeText: "08:00–12:00", hours: 4, dayNo: 1, karensDay: true, status: "approved", decidedBy: "Caisa Carning" });
    expect(posts[1]).toMatchObject({ timeText: "08:00–16:30", hours: 8, dayNo: 4, karensDay: false, status: "pending" });
    expect(sickPeriodOverviews(data, E, 2027)[0]).toMatchObject({ firstDay: "2027-01-15", lastDay: "2027-01-18", days: 4, karens: true, sickPayDays: 4, fkDays: 0 });
  });
});
