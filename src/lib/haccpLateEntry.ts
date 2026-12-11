import { haccpStockholmIso } from "@/lib/haccp";

/** Baldvins beslut 2026-12-11: isvattentest godkänt om avvikelsen från 0 °C är högst 0,5 °C. Samma värde i haccp_ccp_limits(). */
export const ICE_TOLERANCE_C = 0.5;

export function iceTestApproved(readingC: number): boolean {
  return Math.abs(readingC) <= ICE_TOLERANCE_C + 1e-9;
}

/** Svenskt datum (YYYY-MM-DD) för en tidpunkt. */
export const stockholmDay = (value: string | Date) => new Date(value).toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm" });

/** Efterregistrerad = förd in en senare svensk dag än mätdagen. */
export function isLateEntry(measuredDay: string, enteredAt: string | null | undefined): boolean {
  return !!enteredAt && stockholmDay(enteredAt) > measuredDay;
}

/** Infört efter att dagen signerades (dagens ögonblicksbild ändras aldrig). */
export function enteredAfterSigning(enteredAt: string | null | undefined, signedAt: string | null | undefined): boolean {
  return !!enteredAt && !!signedAt && new Date(enteredAt).getTime() > new Date(signedAt).getTime();
}

/** Datum + klockslag (svensk tid) till ISO. Kastar om tiden ligger i framtiden. */
export function lateMeasuredAt(date: string, time: string, now = new Date()): string {
  if (!date || !/^\d{2}:\d{2}$/.test(time)) throw new Error("Ange datum och klockslag");
  const iso = haccpStockholmIso(`${date}T${time}`);
  if (new Date(iso).getTime() > now.getTime()) throw new Error("Datum och klockslag får inte ligga i framtiden");
  return iso;
}

const nextDay = (d: string) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };

/** Nedkylningens start: samma eller senare klockslag än koket klart = samma dygn, tidigare = nästa dygn. */
export function chillStartAt(date: string, doneTime: string, startTime: string): string {
  return haccpStockholmIso(`${startTime < doneTime ? nextDay(date) : date}T${startTime}`);
}

/** Nedkylningens slut räknat från faktisk start: senare klockslag = samma dygn, tidigare = dygnet efter, samma = fel. */
export function chillEndAt(startIso: string, endTime: string): string {
  const day = stockholmDay(startIso);
  const startTime = new Date(startIso).toLocaleTimeString("sv-SE", { timeZone: "Europe/Stockholm", hour: "2-digit", minute: "2-digit" });
  if (endTime === startTime) throw new Error("Nedkylningens slut måste vara efter starten");
  return haccpStockholmIso(`${endTime < startTime ? nextDay(day) : day}T${endTime}`);
}

export type CcpLimits = { core_min_c: number; chill_max_c: number; chill_max_minutes: number };

/** Förhandsbedömning i formuläret; databasen gör den bindande bedömningen. */
export function assessCookBatch(l: CcpLimits, coreC: number, chill?: { startIso: string; endIso: string; endTempC: number } | null) {
  const reasons: string[] = [];
  if (coreC < l.core_min_c) reasons.push(`Kärntemperatur ${coreC} °C, minst ${l.core_min_c} °C krävs`);
  let minutes: number | null = null;
  if (chill) {
    minutes = Math.round((new Date(chill.endIso).getTime() - new Date(chill.startIso).getTime()) / 60000);
    if (chill.endTempC > l.chill_max_c) reasons.push(`Sluttemperatur ${chill.endTempC} °C, högst ${l.chill_max_c} °C`);
    if (minutes > l.chill_max_minutes) reasons.push(`Nedkylning ${minutes} minuter, högst ${l.chill_max_minutes} minuter`);
  }
  return { ok: reasons.length === 0, reasons, minutes };
}

/** Kopiera en text till flera markerade avvikelser. */
export function applyToSelected<T extends Record<string, string>>(drafts: Record<string, T>, ids: string[], field: keyof T, text: string): Record<string, T> {
  const next = { ...drafts };
  for (const id of ids) next[id] = { ...(next[id] ?? {} as T), [field]: text };
  return next;
}
