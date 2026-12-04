import type { TimeEntry } from "@/hooks/useClock";
import { effectiveEntries, summarizeDays } from "@/lib/timeEntries";

/** Förhandsvisar en ändring: samma regel som correct_time_entries (ordningen in → rast → ut behålls). */
export function previewCorrection(dayEntries: TimeEntry[], changes: Record<string, string>) {
  const eff = effectiveEntries(dayEntries);
  let prev = -Infinity;
  for (const e of eff) {
    const t = new Date(changes[e.id] ?? e.occurred_at).getTime();
    if (!Number.isFinite(t)) return { ok: false as const, error: "Ogiltig tid" };
    if (t < prev) return { ok: false as const, error: "Utstämplingen får inte vara före instämplingen och rasten måste ligga inom passet." };
    prev = t;
  }
  const next = eff.map((e) => ({ ...e, occurred_at: changes[e.id] ?? e.occurred_at }));
  const work = summarizeDays(next).reduce((s, d) => s + d.work_seconds, 0);
  return { ok: true as const, workSeconds: work };
}
