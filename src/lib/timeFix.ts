import type { TimeEntry } from "@/hooks/useClock";
import { buildManualRows } from "@/lib/manualClockIn";
import { fromLocalInput, toLocalInput } from "@/lib/forgottenClockOut";

/** Use the scheduled start only after it has passed, otherwise the current Stockholm time. */
export function clockInStart(day: string, scheduled?: string | null, now = new Date()) {
  const current = toLocalInput(now.toISOString()).slice(11, 16);
  const start = scheduled?.slice(0, 5);
  return start && Date.parse(fromLocalInput(`${day}T${start}`)) <= now.getTime() ? start : current;
}
export function initialOut(day: string, recorded?: string | null, scheduled?: string | null, today = toLocalInput(new Date().toISOString()).slice(0, 10)) {
  return recorded ? toLocalInput(recorded).slice(11, 16) : day === today ? "" : scheduled?.slice(0, 5) ?? "";
}
export type FixResult = { ok: false; error: string } | { ok: true; rows: FixRow[]; changed: boolean };
export type FixRow = { id?: string; type: TimeEntry["type"]; occurred_at: string };
export function timeSegments(rows: TimeEntry[]): TimeEntry[][] {
  const groups: TimeEntry[][] = [];
  for (const row of rows) {
    if (row.type === "in" || !groups.length) groups.push([]);
    groups[groups.length - 1]?.push(row);
  }
  return groups;
}
export function breakMinutes(rows: TimeEntry[]) {
  let start: number | null = null, minutes = 0;
  for (const row of rows) {
    if (row.type === "rast_start") start = Date.parse(row.occurred_at);
    if (row.type === "rast_slut" && start !== null) { minutes += (Date.parse(row.occurred_at) - start) / 60000; start = null; }
  }
  return minutes;
}
const sameMinute = (row: TimeEntry | undefined, hhmm: string) => row && toLocalInput(row.occurred_at).slice(11, 16) === hhmm;
/** Keeps unedited seconds, break positions and other shifts; returns the complete desired day. */
export function buildTimeFix(rows: TimeEntry[], segment: TimeEntry[], day: string, inTime: string, outTime: string, minutes: number, breakStart?: string, resetBreak = false): FixResult {
  if (!Number.isFinite(minutes) || minutes < 0) return { ok: false as const, error: "Ange rasten i minuter, 0 eller mer." };
  const selected = new Set(segment.map((e) => e.id));
  const other: FixRow[] = rows.filter((e) => !selected.has(e.id)).map((e) => ({ id: e.id, type: e.type, occurred_at: e.occurred_at }));
  if (!inTime && !outTime) return { ok: true as const, rows: other, changed: segment.length > 0 };
  const built = buildManualRows(day, inTime, outTime, minutes);
  if (built.ok === false) return { ok: false, error: built.error };
  const sourceIn = segment.find((e) => e.type === "in"), sourceOut = segment.find((e) => e.type === "ut");
  const inAt = sameMinute(sourceIn, inTime) ? sourceIn?.occurred_at : built.rows[0]?.occurred_at;
  const outAt = sameMinute(sourceOut, outTime) ? sourceOut?.occurred_at : built.rows.find((e) => e.type === "ut")?.occurred_at;
  const oldBreaks = segment.filter((e) => e.type === "rast_start" || e.type === "rast_slut");
  const oldStart = oldBreaks[0] ? toLocalInput(oldBreaks[0].occurred_at).slice(11, 16) : "";
  const preserve = !resetBreak && minutes === Number(breakMinutes(segment).toFixed(2)) && (!breakStart || breakStart === oldStart) && oldBreaks.every((e) => Date.parse(e.occurred_at) > Date.parse(inAt ?? "") && (!outAt || Date.parse(e.occurred_at) < Date.parse(outAt)));
  let breaks: FixRow[] = preserve ? oldBreaks.map((e) => ({ id: e.id, type: e.type, occurred_at: e.occurred_at })) : built.rows.filter((e) => e.type === "rast_start" || e.type === "rast_slut");
  // An unfinished break is preserved while the shift remains open, but closed when an Out is supplied.
  if (outAt && breaks.length && breaks[breaks.length - 1]?.type === "rast_start") {
    if (minutes <= 0) return { ok: false as const, error: "Ange hur lång rasten var innan du sparar Ut." };
    breaks = built.rows.filter((e) => e.type === "rast_start" || e.type === "rast_slut");
  }
  if (!preserve && breakStart && minutes > 0 && outAt) {
    const start = fromLocalInput(`${day}T${breakStart}`);
    breaks = [{ type: "rast_start", occurred_at: start }, { type: "rast_slut", occurred_at: new Date(Date.parse(start) + minutes * 60000).toISOString() }];
  }
  const wanted: FixRow[] = [...(inAt ? [{ type: "in" as const, occurred_at: inAt }] : []), ...breaks, ...(outAt ? [{ type: "ut" as const, occurred_at: outAt }] : [])];
  const used = new Set<string>();
  for (const row of wanted) {
    const old = segment.find((e) => e.type === row.type && !used.has(e.id) && e.occurred_at === row.occurred_at) ?? segment.find((e) => e.type === row.type && !used.has(e.id));
    if (old) { row.id = old.id; used.add(old.id); }
  }
  for (let i = 0; i < wanted.length; i++) {
    const row = wanted[i];
    if (!row || !Number.isFinite(Date.parse(row.occurred_at))) return { ok: false as const, error: "Kontrollera tiderna." };
    if (i > 0 && Date.parse(row.occurred_at) <= Date.parse(wanted[i - 1]?.occurred_at ?? "")) return { ok: false as const, error: "Ut måste vara efter In och rasten ligga inom passet." };
  }
  const result = [...other, ...wanted].sort((a, b) => a.occurred_at.localeCompare(b.occurred_at));
  const original = rows.map((e) => ({ id: e.id, type: e.type, occurred_at: e.occurred_at }));
  return { ok: true as const, rows: result, changed: JSON.stringify(original.map((e) => [e.id, e.type, Date.parse(e.occurred_at)])) !== JSON.stringify(result.map((e) => [e.id, e.type, Date.parse(e.occurred_at)])) };
}
