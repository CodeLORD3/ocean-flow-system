/**
 * Egen frånvaro per dag i det egna schemat. Ren presentation av befintliga
 * frånvarodata (absence_requests, absence_days, absence_types). Inga regler
 * för lön, attest eller schema räknas här, och bara den egna personens rader
 * släpps igenom även om anroparen skulle ha läsrätt till fler.
 */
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
}
export interface OwnAbsenceDayRow {
  request_id: string;
  employee_id: string;
  date: string;
  extent_pct: number | string | null;
  hours: number | string | null;
  shift_id: string | null;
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

export function ownAbsenceByDate(input: OwnAbsenceData & {
  employeeIds: string[]; from: string; to: string; today: string;
}): Map<string, OwnAbsenceMark[]> {
  const own = new Set(input.employeeIds);
  const typeById = new Map(input.types.map((type) => [type.id, type]));
  const daysByRequest = new Map<string, OwnAbsenceDayRow[]>();
  for (const day of input.days) {
    if (!own.has(day.employee_id)) continue;
    daysByRequest.set(day.request_id, [...(daysByRequest.get(day.request_id) ?? []), day]);
  }
  const result = new Map<string, OwnAbsenceMark[]>();
  const push = (request: OwnAbsenceRequestRow, status: OwnAbsenceStatus, date: string, pctRaw: number | string | null) => {
    if (date < input.from || date > input.to) return;
    const type = typeById.get(request.absence_type_id);
    const parsed = Number(pctRaw ?? 100);
    const pct = Number.isFinite(parsed) && parsed > 0 ? parsed : 100;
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
      strikesShift: status === "approved" && pct >= 100,
    }]);
  };
  for (const request of input.requests) {
    if (!own.has(request.employee_id)) continue;
    const status = ownAbsenceStatus(request.status);
    if (!status) continue;
    const dayRows = daysByRequest.get(request.id);
    if (dayRows?.length) {
      // Dagraderna är det som faktiskt registrerats och går före datumintervallet.
      for (const day of dayRows) push(request, status, day.date, day.extent_pct ?? request.extent_pct);
      continue;
    }
    const start = request.date_from ?? request.start_date;
    const isSick = Boolean(typeById.get(request.absence_type_id)?.is_sick);
    // Pågående sjukperiod utan slutdatum visas till och med i dag.
    const end = request.date_to ?? request.end_date ?? (isSick && input.today > start ? input.today : start);
    for (let day = start > input.from ? start : input.from; day <= end && day <= input.to; day = nextDay(day)) {
      push(request, status, day, request.extent_pct);
    }
  }
  for (const marks of result.values()) marks.sort((a, b) => STATUS[a.status].order - STATUS[b.status].order || a.label.localeCompare(b.label, "sv"));
  return result;
}

export const shiftStruckByAbsence = (marks: OwnAbsenceMark[] | undefined) => Boolean(marks?.some((mark) => mark.strikesShift));
export const ownAbsenceText = (mark: OwnAbsenceMark) => (mark.part ? `${mark.label} · ${mark.part}` : mark.label);
