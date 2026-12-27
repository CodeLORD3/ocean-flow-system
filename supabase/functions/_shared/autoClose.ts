/**
 * Automatisk utstämpling (public.auto_close_open_time_entries, 16 timmar) och
 * vad klockan gör när personen trycker efter att ha blivit utstämplad av den.
 * Ren logik utan databas, så att reglerna kan testas.
 */

/** Anteckningen på en automatisk utstämpling börjar alltid så här. */
export const AUTO_CLOSE_NOTE_PREFIX = "Automatiskt avslutad efter ";
/** Så länge efter en automatisk utstämpling räknas ett tryck som den verkliga utstämplingen. */
export const AUTO_CLOSE_CORRECT_WINDOW_MS = 4 * 3600_000;
/** Samma gräns som databasen: ingen stängs innan 16 timmar gått sedan instämpling. */
export const AUTO_CLOSE_MIN_OPEN_MS = 16 * 3600_000;

export interface AutoCloseRow {
  id?: string;
  type: string;
  occurred_at: string;
  note?: string | null;
  corrects_entry_id?: string | null;
  correction_kind?: string | null;
}

/** Är raden en automatisk utstämpling som ingen har rättat? */
export function isAutoCloseOut(row: AutoCloseRow | null | undefined): boolean {
  return !!row && row.type === "ut" && !row.corrects_entry_id && !row.correction_kind &&
    (row.note ?? "").startsWith(AUTO_CLOSE_NOTE_PREFIX);
}

/**
 * Senaste gällande stämpling är en automatisk utstämpling från de senaste
 * 4 timmarna: personen arbetar troligen fortfarande. Då ska klockan föreslå
 * "Ut", och trycket ersätter den automatiska raden med verklig tid.
 */
export function autoCloseToCorrect<T extends AutoCloseRow>(last: T | null | undefined, now = Date.now()): T | null {
  if (!last || !isAutoCloseOut(last)) return null;
  const age = now - new Date(last.occurred_at).getTime();
  return age >= 0 && age <= AUTO_CLOSE_CORRECT_WINDOW_MS ? last : null;
}

/**
 * Nattjobbet auto-clock-out-shifts stänger bara rader från en tidigare dag som
 * stått öppna i minst 16 timmar, och aldrig när stämpeljournalen fortfarande
 * är öppen: då sköter journalens egen regel avslutet och raden byggs om därifrån.
 */
export function staffShiftCloseAllowed(input: { clockedInAt: string; startOfToday: Date; now?: number; journalOpen: boolean }): boolean {
  const started = new Date(input.clockedInAt).getTime();
  if (started >= input.startOfToday.getTime()) return false;
  if ((input.now ?? Date.now()) - started < AUTO_CLOSE_MIN_OPEN_MS) return false;
  return !input.journalOpen;
}
