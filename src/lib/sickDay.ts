/**
 * Sjukanmälan för en enda dag (admin/HR). Reglerna avgörs i databasen
 * (admin_register_sick_day / admin_undo_sick_day); här finns bara texter och
 * förhandsvisning av samma regler. Inget räknas om i lön, attest eller schema.
 */
export interface SickDayPeriod { first_day: string; last_day: string | null }
export interface SickDayRequest {
  id: string;
  employee_id: string;
  absence_type_id: string;
  start_date: string;
  end_date: string | null;
  status: string;
}

/** Återinsjuknande inom så här många dagar ger ingen ny karens (absence_policies.reinjury_window_days). */
export const SICK_REINJURY_WINDOW_DAYS = 5;

const dayNumber = (day: string) => Math.round(Date.parse(`${day}T12:00:00Z`) / 86_400_000);

export function sickDayDateText(day: string): string {
  return new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${day}T12:00:00Z`),
  );
}

export function sickDayHoursText(hours: number | string | null | undefined): string {
  const n = hours === null || hours === undefined || hours === "" ? NaN : Number(hours);
  if (!Number.isFinite(n) || n <= 0) return "inget pass schemalagt";
  return `${new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 2 }).format(n)} h enligt schema`;
}

/** Bekräftelsen efter Spara, till exempel "Sjuk 18 december 2026: 8 h enligt schema". */
export function sickDayConfirmation(day: string, hours: number | string | null | undefined, timeText?: string | null): string {
  return `Sjuk ${sickDayDateText(day)}${timeText ? ` ${timeText}` : ""}: ${sickDayHoursText(hours)}`;
}

export type SickDayPeriodPreview =
  | { kind: "open"; firstDay: string }
  | { kind: "same"; firstDay: string }
  | { kind: "new"; karens: boolean };

/**
 * Vad som händer med sjukperioden om dagen sparas: pågående period utan slut
 * stoppar, dag i följd hamnar i samma period (en karens), annars ny period
 * med karens om inte en tidigare period slutade inom återinsjuknandefönstret.
 */
export function sickDayPeriodPreview(
  periods: readonly SickDayPeriod[],
  day: string,
  windowDays = SICK_REINJURY_WINDOW_DAYS,
): SickDayPeriodPreview {
  const d = dayNumber(day);
  const open = periods.find((p) => p.last_day === null && dayNumber(p.first_day) <= d);
  if (open) return { kind: "open", firstDay: open.first_day };
  const closed = periods.filter((p) => p.last_day !== null) as { first_day: string; last_day: string }[];
  const covering = closed.find((p) => dayNumber(p.first_day) <= d && dayNumber(p.last_day) >= d);
  if (covering) return { kind: "same", firstDay: covering.first_day };
  const before = closed.find((p) => dayNumber(p.last_day) === d - 1);
  if (before) return { kind: "same", firstDay: before.first_day };
  if (closed.some((p) => dayNumber(p.first_day) === d + 1)) return { kind: "same", firstDay: day };
  const reinjury = closed.some((p) => dayNumber(p.last_day) < d && d - dayNumber(p.last_day) <= windowDays);
  return { kind: "new", karens: !reinjury };
}

export function sickDayPeriodText(preview: SickDayPeriodPreview): string {
  if (preview.kind === "open")
    return `Pågående sjukperiod sedan ${sickDayDateText(preview.firstDay)}. Friskanmäl den först, den ändras inte här.`;
  if (preview.kind === "same") return `Samma sjukperiod som från ${sickDayDateText(preview.firstDay)}, ingen ny karens.`;
  return preview.karens ? "Ny sjukperiod med karens." : "Återinsjuknande inom fem dagar, ingen ny karens.";
}

/**
 * Befintlig godkänd sjukfrånvaro på dagen: en endagsanmälan kan ångras här,
 * längre eller pågående frånvaro ändras i Registrera frånvaro.
 */
export function sickDayExisting(
  requests: readonly SickDayRequest[],
  sickTypeIds: ReadonlySet<string>,
  employeeId: string,
  day: string,
): { request: SickDayRequest; undoable: boolean } | null {
  const hit = requests.find(
    (r) =>
      r.employee_id === employeeId &&
      sickTypeIds.has(r.absence_type_id) &&
      (r.status === "approved" || r.status === "auto_approved") &&
      r.start_date <= day &&
      (r.end_date === null || r.end_date >= day),
  );
  if (!hit) return null;
  return { request: hit, undoable: hit.status === "approved" && hit.end_date === hit.start_date };
}

/** Värdet för "Sjuk" i passdialogens Skifttyp. Ingen riktig skifttyp: passets egen typ ändras aldrig. */
export const SHIFT_SICK_VALUE = "__sjuk";

export type ShiftSickAction = "register" | "undo" | "already" | "locked" | "none";

/**
 * Vad Spara gör med sjukdagen i passdialogen: Sjuk vald på en frisk dag
 * registrerar, annan skifttyp på en sjukanmäld dag ångrar (bara endagsanmälan).
 */
export function shiftSickAction(selected: boolean, existing: { undoable: boolean } | null): ShiftSickAction {
  if (selected) return existing ? "already" : "register";
  if (!existing) return "none";
  return existing.undoable ? "undo" : "locked";
}

/** Bekräftelsen från passdialogen, till exempel "Sjuk 18 december 2026 08:00–16:30, 8 h". */
export function shiftSickConfirmation(day: string, timeText: string, hours: number | string | null | undefined): string {
  const n = hours === null || hours === undefined || hours === "" ? NaN : Number(hours);
  const h = Number.isFinite(n) && n > 0 ? `${new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 2 }).format(n)} h` : "inget pass schemalagt";
  return `Sjuk ${sickDayDateText(day)} ${timeText}, ${h}`;
}

type ShiftFields = { date?: string | null; start_time?: string | null; end_time?: string | null; break_minutes?: number | null; shift_type_id?: string | null; employee_id?: string | null; note?: string | null };

/** Om passet självt ändrats i dialogen, så att ett ångrat sjukval inte sparar om ett orört pass. */
export function shiftFieldsChanged(a: ShiftFields, b: ShiftFields): boolean {
  const t = (v?: string | null) => (v ?? "").slice(0, 5);
  return (
    (a.date ?? "") !== (b.date ?? "") || t(a.start_time) !== t(b.start_time) || t(a.end_time) !== t(b.end_time) ||
    Number(a.break_minutes ?? 0) !== Number(b.break_minutes ?? 0) || (a.shift_type_id ?? "") !== (b.shift_type_id ?? "") ||
    (a.employee_id ?? "") !== (b.employee_id ?? "") || (a.note ?? "") !== (b.note ?? "")
  );
}
