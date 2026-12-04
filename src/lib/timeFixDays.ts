import type { TimeEntry } from "@/hooks/useClock";
import { toLocalInput } from "@/lib/forgottenClockOut";
import { timeSegments } from "@/lib/timeFix";
import type { FixRow } from "@/lib/timeFix";

export type FixShift = { id: string; start_time: string; end_time: string; break_minutes: number | null; store_id: string | null };
export type FixDayData = { entries: TimeEntry[]; shifts: FixShift[]; work: { minutes: number; break: number }; payroll?: { paid: boolean; period: string } | null };
export const personNameOrder = (a: { employee_name: string }, b: { employee_name: string }) => a.employee_name.localeCompare(b.employee_name, "sv-SE");
export function daysInMonth(month: string): string[] {
  if (!/^\d{4}-\d{2}$/.test(month)) return [];
  const [year, m] = month.split("-").map(Number);
  if (m < 1 || m > 12) return [];
  return Array.from({ length: new Date(Date.UTC(year, m, 0)).getUTCDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}
export function dayWorkplace(entries: TimeEntry[], shift?: FixShift, fallback?: string | null) {
  return entries.find((e) => e.store_id)?.store_id ?? shift?.store_id ?? fallback ?? "";
}
/** Existing day save voids replaced IDs and appends new rows at the chosen workplace. */
export function workplaceFixRows(rows: FixRow[], segment: TimeEntry[], workplace: string) {
  const moved = Boolean(workplace) && segment.some((e) => e.store_id !== workplace);
  const ids = new Set(segment.map((e) => e.id));
  return { moved, rows: moved ? rows.map((r) => r.id && ids.has(r.id) ? { type: r.type, occurred_at: r.occurred_at } : r) : rows };
}
export function fixDayFlags(data: FixDayData, day: string, now = new Date()): string[] {
  const localNow = toLocalInput(now.toISOString());
  const past = day < localNow.slice(0, 10);
  const dueStart = past || (day === localNow.slice(0, 10) && data.shifts.some((s) => s.start_time.slice(0, 5) <= localNow.slice(11, 16)));
  const dueEnd = past || (day === localNow.slice(0, 10) && data.shifts.some((s) => s.end_time.slice(0, 5) <= localNow.slice(11, 16) && s.end_time > s.start_time));
  const segments = timeSegments(data.entries);
  const flags: string[] = [];
  const missingIn = segments.some((s) => !s.some((e) => e.type === "in")) || (dueStart && data.shifts.length > 0 && segments.length < data.shifts.length);
  const missingOut = segments.some((s) => s.some((e) => e.type === "in") && !s.some((e) => e.type === "ut")) || (dueEnd && data.shifts.length > 0 && !data.entries.some((e) => e.type === "ut"));
  if (missingIn) flags.push("Saknar in");
  if (missingOut) flags.push(dueEnd || past ? "Saknar ut" : "Pågår");
  const at = (iso?: string) => iso ? toLocalInput(iso).slice(11, 16) : "";
  const different = data.entries.length > 0 && (data.shifts.length !== segments.length || segments.some((s, i) => {
    const shift = data.shifts[i];
    if (!shift) return true;
    const start = s.find((e) => e.type === "in"), end = s.find((e) => e.type === "ut");
    return Boolean(start && at(start.occurred_at) !== shift.start_time.slice(0, 5)) || Boolean(end && at(end.occurred_at) !== shift.end_time.slice(0, 5));
  }));
  if (different || (data.entries.some((e) => e.type === "rast_start") && !data.entries.some((e) => e.type === "rast_slut") && data.entries.some((e) => e.type === "ut"))) flags.push("Avvikelse mot schema");
  return flags;
}