import { fromLocalInput } from "@/lib/forgottenClockOut";

export type ManualRow = { type: "in" | "rast_start" | "rast_slut" | "ut"; occurred_at: string };

/** Rastregeln: 0 min under 5 h, annars 30 min. */
export const defaultBreakMinutes = (inHHMM: string, outHHMM: string) => {
  if (!inHHMM || !outHHMM) return 0;
  const m = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  const len = m(outHHMM) - m(inHHMM);
  return len >= 300 ? 30 : 0;
};

/** Bygger raderna (in, ev. rast mitt i passet, ev. ut) och arbetad tid. Utan ut: ingen rast. */
export function buildManualRows(day: string, inHHMM: string, outHHMM: string, breakMinutes: number, toIso: (local: string) => string = fromLocalInput) {
  if (!inHHMM) return { ok: false as const, error: "Ange instämpling." };
  const inIso = toIso(`${day}T${inHHMM}`);
  const rows: ManualRow[] = [{ type: "in", occurred_at: inIso }];
  if (!outHHMM) return { ok: true as const, rows, workSeconds: null };
  const outIso = toIso(`${day}T${outHHMM}`);
  const span = (new Date(outIso).getTime() - new Date(inIso).getTime()) / 1000;
  if (span <= 0) return { ok: false as const, error: "Utstämplingen måste vara efter instämplingen." };
  const b = Math.max(0, Math.round(breakMinutes)) * 60;
  if (b >= span) return { ok: false as const, error: "Rasten måste ligga inom passet." };
  if (b > 0) {
    const mid = new Date(inIso).getTime() + (span - b) / 2 * 1000;
    rows.push({ type: "rast_start", occurred_at: new Date(mid).toISOString() }, { type: "rast_slut", occurred_at: new Date(mid + b * 1000).toISOString() });
  }
  rows.push({ type: "ut", occurred_at: outIso });
  return { ok: true as const, rows, workSeconds: span - b };
}
