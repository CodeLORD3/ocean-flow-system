/**
 * Frånvaro i attesten. En dag med godkänd frånvaro visas som frånvaro (typ,
 * klockslag, timmar) i stället för "ingen stämpling". Godkänn betyder alltid
 * stämplad tid, alltså ingen arbetad tid för frånvarodelen: schematid erbjuds
 * aldrig för tid som frånvaron täcker. Frånvaron själv går till löneunderlaget
 * som sin frånvarokod, oberoende av attesten. Här räknas inga minuter.
 */
import { absenceClock, absenceTimeText, absenceTimesValid } from "@/lib/absenceTime";
import type { AttestPart, PartKind } from "@/lib/attestParts";
import type { OwnAbsenceData } from "@/lib/ownAbsence";

export const ATTEST_ABSENCE_NEUTRAL = "Frånvaro";

export interface AttestAbsence {
  employeeId: string;
  date: string;
  /** Frånvarotypens namn, eller "Frånvaro" för den som inte får se anledningen. */
  label: string;
  isSick: boolean;
  start: string | null;
  end: string | null;
  hours: number | null;
  extentPct: number;
}

export interface AttestSickPeriodRow { employee_id: string; first_day: string; last_day: string | null }

export interface AttestAbsenceRow {
  status: string;
  computed?: {
    model?: string;
    parts?: AttestPart[];
    scheduled_minutes?: number;
    clocked_minutes?: number;
    tolerance_minutes?: number;
    first_in?: string | null;
    sched_from?: string;
    sched_to?: string;
    eff_in?: string;
    eff_out?: string;
  } | null;
  part_decisions?: Record<string, unknown> | null;
}

export interface AttestAbsenceView {
  absence: AttestAbsence;
  /** Hela passet eller en del av det. */
  coverage: "hel" | "del";
  stamped: boolean;
  /** Till exempel "Semester · 08:00–16:30 · 8 h enligt schema". */
  text: string;
  /** "Stämplad på semesterdag" när personen stämplat under frånvaron, annars null. */
  flag: string | null;
  /** Avvikelser som frånvaron förklarar: där erbjuds bara stämplad tid. */
  explains: PartKind[];
  /** Enkel Godkänn: del = beslut på "ingen stämpling", dag = hela dagen som stämplad (0 min). */
  approve: "del" | "dag" | null;
}

const key = (employeeId: string, date: string) => `${employeeId}|${date}`;
const num = (value: unknown) => (value === null || value === undefined || value === "" ? null : Number(value));

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Godkänd frånvaro per person och dag inom intervallet. Frånvarodagar går
 * först; därefter godkända perioder utan dagrad och sjukperioder (utan klockslag).
 * `showReason` false döljer anledningen: bara admin/HR får se den.
 */
export function attestAbsenceIndex(
  input: OwnAbsenceData & { sickPeriods?: AttestSickPeriodRow[]; from: string; to: string; today: string; showReason: boolean },
): Map<string, AttestAbsence> {
  const types = new Map(input.types.map((t) => [t.id, t]));
  const approved = new Map(input.requests.filter((r) => r.status === "approved").map((r) => [r.id, r]));
  const index = new Map<string, AttestAbsence>();
  const put = (a: AttestAbsence) => {
    if (a.date < input.from || a.date > input.to) return;
    const k = key(a.employeeId, a.date);
    const prev = index.get(k);
    if (!prev || (!absenceTimesValid(prev.start, prev.end) && absenceTimesValid(a.start, a.end))) index.set(k, a);
  };
  const labelOf = (typeId: string | null) => {
    const type = typeId ? types.get(typeId) : undefined;
    return { label: input.showReason ? (type?.name ?? ATTEST_ABSENCE_NEUTRAL) : ATTEST_ABSENCE_NEUTRAL, isSick: Boolean(type?.is_sick) };
  };
  const withDay = new Set<string>();
  for (const day of input.days) {
    const request = approved.get(day.request_id);
    if (!request) continue;
    withDay.add(request.id);
    put({
      employeeId: day.employee_id, date: day.date, ...labelOf(request.absence_type_id),
      start: day.start_time ?? null, end: day.end_time ?? null,
      hours: num(day.hours), extentPct: num(day.extent_pct) ?? num(request.extent_pct) ?? 100,
    });
  }
  const range = (employeeId: string, first: string, last: string | null, make: (date: string) => AttestAbsence) => {
    const stop = [last ?? input.today, input.to].sort()[0];
    for (let date = first > input.from ? first : input.from, i = 0; date <= stop && i < 400; date = addDays(date, 1), i++) {
      if (!index.has(key(employeeId, date))) put(make(date));
    }
  };
  for (const request of approved.values()) {
    if (withDay.has(request.id)) continue;
    range(request.employee_id, request.start_date, request.end_date, (date) => ({
      employeeId: request.employee_id, date, ...labelOf(request.absence_type_id),
      start: request.start_time ?? null, end: request.end_time ?? null, hours: null, extentPct: num(request.extent_pct) ?? 100,
    }));
  }
  for (const period of input.sickPeriods ?? []) {
    range(period.employee_id, period.first_day, period.last_day, (date) => ({
      employeeId: period.employee_id, date, label: input.showReason ? "Sjuk" : ATTEST_ABSENCE_NEUTRAL, isSick: true,
      start: null, end: null, hours: null, extentPct: 100,
    }));
  }
  return index;
}

export const attestAbsenceOf = (index: Map<string, AttestAbsence>, row: { employee_id: string; date: string }) =>
  index.get(key(row.employee_id, row.date)) ?? null;

const clockMinutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
const stockholmMinutes = (iso: string) =>
  clockMinutes(new Date(iso).toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Stockholm" }));

/** [start, slut) i minuter från dagens midnatt; slut före start betyder över midnatt. */
function span(start: number, end: number): [number, number] {
  return [start, end <= start ? end + 1440 : end];
}

const hoursText = (hours: number) => `${new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 2 }).format(hours)} h enligt schema`;

export function attestAbsenceFlag(absence: AttestAbsence): string {
  if (absence.label === ATTEST_ABSENCE_NEUTRAL) return "Stämplad på frånvarodag";
  if (absence.isSick) return "Stämplad på sjukdag";
  if (absence.label === "Semester") return "Stämplad på semesterdag";
  return `Stämplad på frånvarodag (${absence.label})`;
}

/** Hur frånvaron ska visas och attesteras på en attestrad. */
export function attestAbsenceView(row: AttestAbsenceRow, absence: AttestAbsence): AttestAbsenceView {
  const c = row.computed ?? {};
  const timed = absenceTimesValid(absence.start, absence.end);
  const sched = c.sched_from && c.sched_to ? span(stockholmMinutes(c.sched_from), stockholmMinutes(c.sched_to)) : null;
  const abs = timed ? span(clockMinutes(absenceClock(absence.start)), clockMinutes(absenceClock(absence.end))) : null;
  const atStart = !abs || !sched || abs[0] <= sched[0];
  const atEnd = !abs || !sched || abs[1] >= sched[1];
  const coverage: "hel" | "del" = abs && sched ? (atStart && atEnd ? "hel" : "del") : absence.extentPct >= 100 ? "hel" : "del";
  const stamped = Number(c.clocked_minutes ?? 0) > 0 || Boolean(c.first_in);

  // Stämplat under frånvaron: hel dag räcker, del av dag kräver överlapp utöver toleransen.
  let stampedInAbsence = stamped && coverage === "hel";
  if (stamped && coverage === "del" && abs && c.eff_in && c.eff_out) {
    const work = span(stockholmMinutes(c.eff_in), stockholmMinutes(c.eff_out));
    const overlap = Math.min(work[1], abs[1]) - Math.max(work[0], abs[0]);
    stampedInAbsence = overlap > Number(c.tolerance_minutes ?? 7);
  }

  const stored = absence.hours && absence.hours > 0 ? absence.hours : null;
  const scheduled = Number(c.scheduled_minutes ?? 0);
  const hours = stored ?? (coverage === "hel" && scheduled > 0 ? Math.round((scheduled / 60) * 100) / 100 : null);
  const text = [absence.label, absenceTimeText(absence.start, absence.end), hours ? hoursText(hours) : null].filter(Boolean).join(" · ");

  const explains: PartKind[] = ["missat_pass"];
  if (atStart) explains.push("sen_in");
  if (atEnd) explains.push("tidig_ut");

  const parts = c.model === "delar" ? (c.parts ?? []) : [];
  const decisions = row.part_decisions ?? {};
  let approve: AttestAbsenceView["approve"] = null;
  if (row.status === "flagged" && coverage === "hel" && !stamped) {
    if (parts.some((p) => p.kind === "missat_pass" && !decisions[p.kind])) approve = "del";
    else if (parts.length === 0) approve = "dag";
  }
  return { absence, coverage, stamped, text, flag: stampedInAbsence ? attestAbsenceFlag(absence) : null, explains, approve };
}

/** Schematid får aldrig väljas för en avvikelse som frånvaron förklarar. */
export const absenceBlocksSchema = (view: AttestAbsenceView | null | undefined, kind: PartKind) =>
  Boolean(view && view.explains.includes(kind));
