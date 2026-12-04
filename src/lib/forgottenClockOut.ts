/**
 * Utstämpling åt personal som glömt. Bara nya journalrader skapas; befintliga stämplingar rörs aldrig.
 * Tider i datetime-local-format ("2026-12-04T17:30") tolkas som svensk tid.
 */
const TZ = "Europe/Stockholm";
const fmt = new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export const toLocalInput = (d: Date | string) => fmt.format(new Date(d)).replace(" ", "T");
export const stockholmDay = (d: Date | string) => toLocalInput(d).slice(0, 10);

/** Svensk lokal tid → ISO. */
export function fromLocalInput(value: string): string {
  const target = Date.parse(`${value}:00Z`);
  if (!Number.isFinite(target)) throw new Error("Ange ett giltigt datum och klockslag");
  let ts = target;
  for (let i = 0; i < 3; i++) ts += target - Date.parse(`${toLocalInput(new Date(ts))}:00Z`);
  return new Date(ts).toISOString();
}

/** Förvald utstämpling: nu om instämplingen var i dag, annars slutet på dagens schemalagda pass. Tomt om inget pass finns. */
export function defaultOutTime(inAt: string, shiftEnd: string | null, now = new Date()): string {
  const day = stockholmDay(inAt);
  if (day === stockholmDay(now)) return toLocalInput(now);
  return shiftEnd ? `${day}T${shiftEnd.slice(0, 5)}` : "";
}

/** Rastregeln: under 5 h ingen rast, annars 30 min med start mitt i passet. */
export function defaultBreak(inAt: string, outLocal: string): { minutes: number; start: string } {
  if (!outLocal) return { minutes: 0, start: "" };
  const a = new Date(inAt).getTime(), b = new Date(fromLocalInput(outLocal)).getTime();
  if (!(b > a) || b - a < 5 * 3600_000) return { minutes: 0, start: "" };
  return { minutes: 30, start: toLocalInput(new Date(a + (b - a) / 2 - 15 * 60_000)) };
}

export interface PunchRow { type: "rast_start" | "rast_slut" | "ut"; occurred_at: string }

/** Raderna som ska skapas. Kastar fel med begriplig text när tiderna inte går ihop. */
export function buildClockOutRows(input: { inAt: string; openBreakStart: string | null; outLocal: string; breakMinutes: number; breakStartLocal: string; breakEndLocal?: string }): PunchRow[] {
  if (!input.outLocal) throw new Error("Ange utstämplingstid.");
  const out = fromLocalInput(input.outLocal);
  if (new Date(out) <= new Date(input.inAt)) throw new Error("Utstämplingen kan inte vara före instämplingen.");
  if (new Date(out).getTime() > Date.now() + 5 * 60_000) throw new Error("Utstämplingen kan inte ligga i framtiden.");
  const rows: PunchRow[] = [];
  if (input.openBreakStart) {
    const end = input.breakEndLocal ? fromLocalInput(input.breakEndLocal) : out;
    if (new Date(end) < new Date(input.openBreakStart) || new Date(end) > new Date(out)) throw new Error("Rasten måste sluta mellan rastens start och utstämplingen.");
    rows.push({ type: "rast_slut", occurred_at: end });
  } else if (input.breakMinutes > 0) {
    if (!input.breakStartLocal) throw new Error("Ange när rasten började.");
    const s = new Date(fromLocalInput(input.breakStartLocal)), e = new Date(s.getTime() + input.breakMinutes * 60_000);
    if (s <= new Date(input.inAt) || e >= new Date(out)) throw new Error("Rasten måste ligga mellan in- och utstämplingen.");
    rows.push({ type: "rast_start", occurred_at: s.toISOString() }, { type: "rast_slut", occurred_at: e.toISOString() });
  }
  rows.push({ type: "ut", occurred_at: out });
  return rows;
}
