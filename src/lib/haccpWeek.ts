/** Tolkar ett temperaturvärde med komma eller punkt. Tomt eller ogiltigt ger null. */
export function parseTemp(value: string): number | null {
  const v = value.trim().replace(",", ".").replace("−", "-");
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
/** Måndagen i den vecka som datumet (ÅÅÅÅ-MM-DD) tillhör. */
export function weekStart(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  const iso = d.getUTCDay() === 0 ? 7 : d.getUTCDay();
  d.setUTCDate(d.getUTCDate() - (iso - 1));
  return d.toISOString().slice(0, 10);
}
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** Termometern är förfallen när senaste isvattentest är äldre än en månad (eller saknas). */
export function iceTestOverdue(lastTested: string | null, today: string): boolean {
  if (!lastTested) return true;
  const limit = new Date(`${today}T12:00:00Z`);
  const day = limit.getUTCDate();
  limit.setUTCMonth(limit.getUTCMonth() - 1);
  if (limit.getUTCDate() !== day) limit.setUTCDate(0);
  return lastTested < limit.toISOString().slice(0, 10);
}
