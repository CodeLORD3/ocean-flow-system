/**
 * Klockslag för frånvaro. All frånvaro visas med datum och tid (från och till).
 * Tiderna sparas per frånvarodag (absence_days.start_time/end_time): angivna
 * klockslag, annars passets start och slut. Saknas båda visas "tid saknas",
 * inga tider hittas på. Timräkningen speglar databasens _absence_time_hours.
 */
export const ABSENCE_TIME_MISSING = "tid saknas";

export interface AbsenceShiftTimes { start_time: string; end_time: string; break_minutes?: number | null }
export interface AbsenceDayTimes { date: string; start_time?: string | null; end_time?: string | null }

const TIME = /^([01]\d|2[0-3]):[0-5]\d/;
export const absenceClock = (value: string | null | undefined) => (value && TIME.test(value) ? value.slice(0, 5) : "");
const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));

/** Båda klockslagen ifyllda och olika. Slut före start betyder över midnatt. */
export function absenceTimesValid(start: string | null | undefined, end: string | null | undefined): boolean {
  const a = absenceClock(start);
  const b = absenceClock(end);
  return Boolean(a && b && a !== b);
}

/** "08:00–16:30", eller "tid saknas" när klockslag inte finns registrerade. */
export function absenceTimeText(start: string | null | undefined, end: string | null | undefined): string {
  return absenceTimesValid(start, end) ? `${absenceClock(start)}–${absenceClock(end)}` : ABSENCE_TIME_MISSING;
}

/** Dagens första pass, det som frånvarotiderna förifylls från. */
export function absenceShiftFor<T extends AbsenceShiftTimes & { date: string }>(shifts: readonly T[], date: string): T | null {
  return [...shifts].filter((shift) => shift.date === date).sort((a, b) => a.start_time.localeCompare(b.start_time))[0] ?? null;
}

/** Alla datum från och med `from` till och med `to` (högst ett år). */
export function absenceDatesInRange(from: string, to: string | null | undefined): string[] {
  if (!from) return [];
  const last = to && to >= from ? to : from;
  const result: string[] = [];
  const date = new Date(`${from}T12:00:00Z`);
  for (let i = 0; i < 367; i++) {
    const key = date.toISOString().slice(0, 10);
    if (key > last) break;
    result.push(key);
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return result;
}

/** Tider måste fyllas i när någon dag i perioden saknar schemalagt pass. */
export function absenceTimesRequired(from: string, to: string | null | undefined, shiftDates: ReadonlySet<string>): boolean {
  return absenceDatesInRange(from, to).some((date) => !shiftDates.has(date));
}

/**
 * Timmar för angivna klockslag inom passet, med passets rast avdragen. Rasten
 * antas ligga mitt i passet. Hela passet ger passets timmar gånger omfattningen.
 * Utan pass sparas inga timmar (null), precis som tidigare.
 */
export function absenceHoursFromTimes(
  start: string | null | undefined,
  end: string | null | undefined,
  shift: AbsenceShiftTimes | null | undefined,
  extentPct = 100,
): number | null {
  if (!shift || !absenceTimesValid(start, end)) return null;
  const ss = minutes(shift.start_time);
  let se = minutes(shift.end_time);
  if (se <= ss) se += 1440;
  let a = minutes(start as string);
  let b = minutes(end as string);
  if (b <= a) b += 1440;
  if (b <= ss && a + 1440 < se) { a += 1440; b += 1440; }
  const rest = Math.min(Math.max(Number(shift.break_minutes ?? 0), 0), se - ss);
  if (a === ss && b === se) return Math.round(((se - ss - rest) / 60) * extentPct) / 100;
  const lo = Math.max(a, ss);
  const hi = Math.min(b, se);
  if (hi <= lo) return null;
  const restFrom = (ss + se) / 2 - rest / 2;
  const overlap = Math.max(0, Math.min(hi, restFrom + rest) - Math.max(lo, restFrom));
  const hours = Math.round(((hi - lo - overlap) / 60) * 100) / 100;
  return hours > 0 ? hours : null;
}

const shortDate = (date: string) =>
  new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));

/**
 * Klockslag för en hel frånvaro: samma tid alla dagar skrivs en gång, annars
 * dag för dag. Dagar utan registrerad tid står som "tid saknas".
 */
export function absenceTimesSummary(days: readonly AbsenceDayTimes[]): string {
  if (!days.length) return ABSENCE_TIME_MISSING;
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const texts = sorted.map((day) => absenceTimeText(day.start_time, day.end_time));
  if (texts.every((text) => text === texts[0])) return sorted.length > 1 && texts[0] !== ABSENCE_TIME_MISSING ? `${texts[0]} varje dag` : texts[0];
  return sorted.map((day, index) => `${shortDate(day.date)} ${texts[index]}`).join(", ");
}

/** Rad i löneunderlaget, till exempel "Sjuk 2026-12-09 08:00–16:30, 8 h enligt schemat". */
export function absenceLineText(label: string, date: string, start: string | null | undefined, end: string | null | undefined, detail?: string | null): string {
  return `${label} ${date} ${absenceTimeText(start, end)}${detail ? `, ${detail}` : ""}`;
}

/** Radens förklaring utan datum och klockslag, så att tiden kan visas färsk från frånvarodagen. */
export function absenceNoteDetail(note: string | null | undefined): string {
  return (note ?? "").replace(/^.*?\d{4}-\d{2}-\d{2} (?:\d{2}:\d{2}–\d{2}:\d{2}|tid saknas)(?:, |$)/, "").trim();
}

/** Klockslagen som står i radens notering, till exempel för sjukperiod utan egen frånvarodag. Annars "tid saknas". */
export function absenceNoteTime(note: string | null | undefined): string {
  return (note ?? "").match(/\d{4}-\d{2}-\d{2} (\d{2}:\d{2}–\d{2}:\d{2})(?:,|$)/)?.[1] ?? ABSENCE_TIME_MISSING;
}
