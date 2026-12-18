/**
 * Egen frånvaro per dag i det egna schemat. Ren presentation av befintliga
 * frånvarodata (absence_requests, absence_days, absence_types). Inga regler
 * för lön, attest eller schema räknas här, och bara den egna personens rader
 * släpps igenom även om anroparen skulle ha läsrätt till fler.
 */
import { absenceTimeText } from "@/lib/absenceTime";

export interface OwnAbsenceRequestRow {
  id: string;
  employee_id: string;
  absence_type_id: string;
  start_date: string;
  end_date: string | null;
  date_from?: string | null;
  date_to?: string | null;
  extent_pct: number | string | null;
  basis?: string | null;
  status: string;
  start_time?: string | null;
  end_time?: string | null;
}
export interface OwnAbsenceDayRow {
  request_id: string;
  employee_id: string;
  date: string;
  extent_pct: number | string | null;
  hours: number | string | null;
  shift_id: string | null;
  start_time?: string | null;
  end_time?: string | null;
}
export interface OwnAbsenceTypeRow { id: string; code: string; name: string; is_sick: boolean }

export type OwnAbsenceStatus = "pending" | "approved" | "rejected";
export interface OwnAbsenceMark {
  key: string;
  requestId: string;
  date: string;
  /** Frånvarotypens svenska namn, till exempel Sjuk eller VAB. */
  label: string;
  isSick: boolean;
  status: OwnAbsenceStatus;
  statusLabel: string;
  tone: "ok" | "progress" | "alert";
  /** Del av dag, null vid hel dag. */
  part: string | null;
  /** Dagens klockslag, till exempel "08:00–16:30", eller "tid saknas". */
  time: string;
  /** Godkänd frånvaro hela dagen: passet visas överstruket. */
  strikesShift: boolean;
}
export interface OwnAbsenceData {
  requests: OwnAbsenceRequestRow[];
  days: OwnAbsenceDayRow[];
  types: OwnAbsenceTypeRow[];
}

export const OWN_ABSENCE_FALLBACK_LABEL = "Övrig frånvaro";

const STATUS: Record<OwnAbsenceStatus, { label: string; tone: OwnAbsenceMark["tone"]; order: number }> = {
  approved: { label: "Godkänd", tone: "ok", order: 0 },
  pending: { label: "Väntar på godkännande", tone: "progress", order: 1 },
  rejected: { label: "Nekad", tone: "alert", order: 2 },
};

/** Avbruten eller okänd status är ingen frånvaro och visas inte i schemat. */
export function ownAbsenceStatus(status: string): OwnAbsenceStatus | null {
  if (status === "pending") return "pending";
  if (status === "approved" || status === "auto_approved") return "approved";
  if (status === "rejected" || status === "avslagen") return "rejected";
  return null;
}

const nextDay = (day: string) => {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
};

function partLabel(pct: number, basis: string | null | undefined) {
  if (!(pct < 100)) return null;
  if (basis === "halvdag" || pct === 50) return "Halvdag";
  return `Del av dag ${String(Math.round(pct * 10) / 10).replace(".", ",")} %`;
}

interface ExpandedAbsenceDay {
  request: OwnAbsenceRequestRow;
  status: OwnAbsenceStatus;
  type: OwnAbsenceTypeRow | undefined;
  date: string;
  pct: number;
  hours: number | null;
  startTime: string | null;
  endTime: string | null;
}

/**
 * En rad per person, ansökan och dag. `employeeIds` null betyder inget
 * personfilter och används bara av adminöversikten, där läsrätten redan är
 * avgjord av databasen.
 */
function expandAbsenceDays(input: OwnAbsenceData & { employeeIds: string[] | null; from: string; to: string; today: string }): ExpandedAbsenceDay[] {
  const own = input.employeeIds ? new Set(input.employeeIds) : null;
  const typeById = new Map(input.types.map((type) => [type.id, type]));
  const daysByRequest = new Map<string, OwnAbsenceDayRow[]>();
  for (const day of input.days) {
    if (own && !own.has(day.employee_id)) continue;
    daysByRequest.set(day.request_id, [...(daysByRequest.get(day.request_id) ?? []), day]);
  }
  const result: ExpandedAbsenceDay[] = [];
  const push = (request: OwnAbsenceRequestRow, status: OwnAbsenceStatus, date: string, pctRaw: number | string | null, hoursRaw: number | string | null, startTime: string | null = null, endTime: string | null = null) => {
    if (date < input.from || date > input.to) return;
    const parsed = Number(pctRaw ?? 100);
    const hours = hoursRaw === null || hoursRaw === undefined || hoursRaw === "" ? null : Number(hoursRaw);
    result.push({
      request, status, date, type: typeById.get(request.absence_type_id),
      pct: Number.isFinite(parsed) && parsed > 0 ? parsed : 100,
      hours: hours !== null && Number.isFinite(hours) ? hours : null,
      startTime, endTime,
    });
  };
  for (const request of input.requests) {
    if (own && !own.has(request.employee_id)) continue;
    const status = ownAbsenceStatus(request.status);
    if (!status) continue;
    const dayRows = daysByRequest.get(request.id)?.filter((day) => day.employee_id === request.employee_id);
    if (dayRows?.length) {
      // Dagraderna är det som faktiskt registrerats och går före datumintervallet.
      for (const day of dayRows) push(request, status, day.date, day.extent_pct ?? request.extent_pct, day.hours, day.start_time ?? null, day.end_time ?? null);
      continue;
    }
    const start = request.date_from ?? request.start_date;
    const isSick = Boolean(typeById.get(request.absence_type_id)?.is_sick);
    // Pågående sjukperiod utan slutdatum visas till och med i dag.
    const end = request.date_to ?? request.end_date ?? (isSick && input.today > start ? input.today : start);
    for (let day = start > input.from ? start : input.from; day <= end && day <= input.to; day = nextDay(day)) {
      push(request, status, day, request.extent_pct, null);
    }
  }
  return result;
}

export function ownAbsenceByDate(input: OwnAbsenceData & {
  employeeIds: string[]; from: string; to: string; today: string;
}): Map<string, OwnAbsenceMark[]> {
  const result = new Map<string, OwnAbsenceMark[]>();
  for (const { request, status, type, date, pct, startTime, endTime } of expandAbsenceDays(input)) {
    result.set(date, [...(result.get(date) ?? []), {
      key: `${request.id}:${date}`,
      requestId: request.id,
      date,
      label: type?.name?.trim() || OWN_ABSENCE_FALLBACK_LABEL,
      isSick: Boolean(type?.is_sick),
      status,
      statusLabel: STATUS[status].label,
      tone: STATUS[status].tone,
      part: partLabel(pct, request.basis),
      time: absenceTimeText(startTime, endTime),
      strikesShift: status === "approved" && pct >= 100,
    }]);
  }
  for (const marks of result.values()) marks.sort((a, b) => STATUS[a.status].order - STATUS[b.status].order || a.label.localeCompare(b.label, "sv"));
  return result;
}

export const shiftStruckByAbsence = (marks: OwnAbsenceMark[] | undefined) => Boolean(marks?.some((mark) => mark.strikesShift));
export const ownAbsenceText = (mark: OwnAbsenceMark) => `${mark.part ? `${mark.label} · ${mark.part}` : mark.label} · ${mark.time}`;

/** Egna avbokade pass visas bara på dagar med godkänd egen frånvaro. */
export function cancelledShiftsOnAbsenceDays<T extends { date: string; start_time: string }>(shifts: T[], marks: Map<string, OwnAbsenceMark[]>) {
  const result = new Map<string, T[]>();
  for (const shift of [...shifts].sort((a, b) => a.date.localeCompare(b.date) || a.start_time.localeCompare(b.start_time))) {
    if (!marks.get(shift.date)?.some((mark) => mark.status === "approved")) continue;
    result.set(shift.date, [...(result.get(shift.date) ?? []), shift]);
  }
  return result;
}

/* ------------------------------------------------------------ sammanställning */

export interface AbsenceSummaryRow {
  typeId: string;
  code: string;
  label: string;
  isSick: boolean;
  daysMonth: number;
  daysYear: number;
  /** Timmar där de finns registrerade på dagraden, annars 0. */
  hoursMonth: number;
  hoursYear: number;
}
export interface AbsenceSummary {
  sick: { month: number; year: number };
  vacation: { month: number; year: number };
  /** Uttagen kompledighet (frånvarotypen Kompledighet). */
  comp: { daysMonth: number; daysYear: number; hoursMonth: number; hoursYear: number };
  /** Övriga typer som har minst en godkänd dag under året. */
  others: AbsenceSummaryRow[];
  rows: AbsenceSummaryRow[];
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Räknar godkända frånvarodagar så som de redan är registrerade: varje dagrad
 * väger sin omfattning (50 % = 0,5 dag). Inget räknas om och inget sparas.
 */
export function absenceSummary(input: OwnAbsenceData & { employeeIds: string[]; year: number; month: number; today: string }): AbsenceSummary {
  const monthKey = `${input.year}-${String(input.month).padStart(2, "0")}`;
  const byType = new Map<string, AbsenceSummaryRow>();
  // Samma person, typ och dag registrerad två gånger räknas en gång (som i löneunderlaget).
  const unique = new Map<string, ExpandedAbsenceDay>();
  for (const day of expandAbsenceDays({ ...input, from: `${input.year}-01-01`, to: `${input.year}-12-31` })) {
    if (day.status !== "approved") continue;
    const key = `${day.request.employee_id}:${day.request.absence_type_id}:${day.date}`;
    const seen = unique.get(key);
    if (!seen || day.pct > seen.pct) unique.set(key, { ...day, hours: day.hours ?? seen?.hours ?? null });
    else if (seen.hours === null && day.hours !== null) seen.hours = day.hours;
  }
  for (const day of unique.values()) {
    const id = day.request.absence_type_id;
    const row = byType.get(id) ?? {
      typeId: id, code: day.type?.code ?? "", label: day.type?.name?.trim() || OWN_ABSENCE_FALLBACK_LABEL,
      isSick: Boolean(day.type?.is_sick), daysMonth: 0, daysYear: 0, hoursMonth: 0, hoursYear: 0,
    };
    const inMonth = day.date.startsWith(monthKey);
    row.daysYear += day.pct / 100;
    row.hoursYear += day.hours ?? 0;
    if (inMonth) { row.daysMonth += day.pct / 100; row.hoursMonth += day.hours ?? 0; }
    byType.set(id, row);
  }
  const rows = [...byType.values()].map((row) => ({
    ...row, daysMonth: round2(row.daysMonth), daysYear: round2(row.daysYear), hoursMonth: round2(row.hoursMonth), hoursYear: round2(row.hoursYear),
  })).sort((a, b) => a.label.localeCompare(b.label, "sv"));
  const sum = (list: AbsenceSummaryRow[], key: "daysMonth" | "daysYear" | "hoursMonth" | "hoursYear") => round2(list.reduce((total, row) => total + row[key], 0));
  const sick = rows.filter((row) => row.isSick);
  const vacation = rows.filter((row) => !row.isSick && row.code === "semester");
  const comp = rows.filter((row) => !row.isSick && row.code === "komp");
  return {
    sick: { month: sum(sick, "daysMonth"), year: sum(sick, "daysYear") },
    vacation: { month: sum(vacation, "daysMonth"), year: sum(vacation, "daysYear") },
    comp: { daysMonth: sum(comp, "daysMonth"), daysYear: sum(comp, "daysYear"), hoursMonth: sum(comp, "hoursMonth"), hoursYear: sum(comp, "hoursYear") },
    others: rows.filter((row) => !row.isSick && row.code !== "semester" && row.code !== "komp"),
    rows,
  };
}

export const summaryHasAbsence = (summary: AbsenceSummary) => summary.rows.some((row) => row.daysYear > 0);

/** 0,5 · 1 · 2,25 */
export const formatAbsenceNumber = (value: number) => String(round2(value)).replace(".", ",");
export const formatCompHours = (minutes: number) => `${formatAbsenceNumber(Math.round((minutes / 60) * 10) / 10)} h`;

export function absenceStatusInfo(status: string) {
  const key = ownAbsenceStatus(status);
  return key ? { key, label: STATUS[key].label, tone: STATUS[key].tone } : null;
}
export const absencePartLabel = (request: Pick<OwnAbsenceRequestRow, "extent_pct" | "basis">) => {
  const pct = Number(request.extent_pct ?? 100);
  return partLabel(Number.isFinite(pct) && pct > 0 ? pct : 100, request.basis);
};
