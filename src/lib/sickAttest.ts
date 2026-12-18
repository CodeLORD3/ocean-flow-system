/**
 * Sjukdagar i attestflödet och sjukperiodens sammanfattning. Bygger bara på
 * sjuklönemotorn (sickPay) och det databasen redan har: inga egna dagräkningar.
 */
import {
  buildSickChains, sickAttestStatus, sickChainDays, sickChainSummary, sickDayInfo, sickKarensText,
  type SickAttestStatus, type SickChainSummary, type SickPeriodRow,
} from "@/lib/sickPay";
import { absenceHoursFromTimes, absenceTimeText } from "@/lib/absenceTime";

export interface SickAttestData {
  today: string;
  can_decide: boolean;
  employees: { id: string; name: string; is_self: boolean }[];
  periods: SickPeriodRow[];
  days: { employee_id: string; date: string; hours: number | null; start_time: string | null; end_time: string | null }[];
  shifts: { employee_id: string; date: string; start_time: string; end_time: string; break_minutes: number | null }[];
  decisions: { employee_id: string; day: string; status: string; note: string | null; decided_by_name: string | null; decided_at: string }[];
  protection: { employee_id: string; kind: string; note: string | null }[];
}

export interface SickAttestPost {
  key: string;
  employeeId: string;
  name: string;
  isSelf: boolean;
  day: string;
  timeText: string;
  hours: number | null;
  dayNo: number;
  karensDay: boolean;
  karensText: string;
  phase: "sjuklon" | "fk";
  certRequired: boolean;
  certReceived: boolean;
  /** Första raden i sjukperioden, den som bär läkarintygsmarkeringen. */
  periodId: string;
  fkDeadline: string | null;
  status: SickAttestStatus;
  decidedBy: string | null;
  decidedAt: string | null;
  note: string | null;
}

const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();

/**
 * En post per sjukdag från och med `from`: dagar med frånvarodag eller pass,
 * och vardagar utan pass (de blir en rad i löneunderlaget). Helgdag utan pass ger ingen post.
 */
export function sickAttestPosts(data: SickAttestData, from: string): SickAttestPost[] {
  const chains = buildSickChains(data.periods, data.today);
  const people = new Map(data.employees.map((e) => [e.id, e]));
  const dayRow = new Map(data.days.map((d) => [`${d.employee_id}|${d.date}`, d]));
  const shift = new Map<string, SickAttestData["shifts"][number]>();
  for (const s of data.shifts) if (!shift.has(`${s.employee_id}|${s.date}`)) shift.set(`${s.employee_id}|${s.date}`, s);
  const decision = new Map(data.decisions.map((d) => [`${d.employee_id}|${d.day}`, d]));
  const posts: SickAttestPost[] = [];
  for (const chain of chains) {
    const person = people.get(chain.employee_id);
    if (!person) continue;
    const summary = sickChainSummary(chain);
    for (const day of sickChainDays(chain)) {
      if (day < from) continue;
      const key = `${chain.employee_id}|${day}`;
      const row = dayRow.get(key);
      const pass = shift.get(key);
      const wd = weekday(day);
      if (!row && !pass && (wd === 0 || wd === 6)) continue;
      const info = sickDayInfo([chain], chain.employee_id, day)!;
      const start = row?.start_time ?? pass?.start_time ?? null;
      const end = row?.end_time ?? pass?.end_time ?? null;
      const stored = row?.hours === null || row?.hours === undefined ? null : Number(row.hours);
      const dec = decision.get(key);
      posts.push({
        key, employeeId: chain.employee_id, name: person.name || "Okänd medarbetare", isSelf: person.is_self, day,
        timeText: absenceTimeText(start, end),
        hours: stored && stored > 0 ? stored : pass ? absenceHoursFromTimes(pass.start_time, pass.end_time, pass) : null,
        dayNo: info.dayNo, karensDay: info.karensDay, karensText: sickKarensText(info), phase: info.phase,
        certRequired: info.certRequired, certReceived: chain.certReceived, periodId: chain.periodIds[0],
        fkDeadline: info.phase === "fk" ? summary.fkDeadline : null,
        status: sickAttestStatus(dec?.status, day),
        decidedBy: dec?.decided_by_name ?? null, decidedAt: dec?.decided_at ?? null, note: dec?.note ?? null,
      });
    }
  }
  return posts.sort((a, b) => a.day.localeCompare(b.day) || a.name.localeCompare(b.name, "sv"));
}

export interface SickPeriodOverview extends SickChainSummary { employeeId: string; periodId: string }

/** Sjukperioder per person som rör året, nyast först. */
export function sickPeriodOverviews(data: SickAttestData, employeeId: string, year: number): SickPeriodOverview[] {
  return buildSickChains(data.periods.filter((p) => p.employee_id === employeeId), data.today)
    .map((chain) => ({ ...sickChainSummary(chain), employeeId, periodId: chain.periodIds[0] }))
    .filter((s) => s.firstDay <= `${year}-12-31` && (s.lastDay ?? data.today) >= `${year}-01-01`)
    .sort((a, b) => b.firstDay.localeCompare(a.firstDay));
}

export const SICK_PROTECTION_LABEL: Record<string, string> = {
  allmant: "Allmänt högriskskydd",
  sarskilt: "Särskilt högriskskydd",
};

export function sickDateText(day: string): string {
  return new Intl.DateTimeFormat("sv-SE", { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));
}

export function sickHoursText(hours: number | null): string {
  return hours && hours > 0 ? `${new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 2 }).format(hours)} h enligt schema` : "inget pass schemalagt";
}
