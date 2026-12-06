export type CatalogRun = { merchant_code: string; kind: "export" | "import" | string; status: string; rows: number | null; actor: string; started_at: string; finished_at: string | null; message: string | null; details: unknown };
type Profile = { merchant_code: string; timezone: string; catalog_robot_enabled?: boolean | null };

const localParts = (d: Date, tz: string) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("sv-SE", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false }).formatToParts(d).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) % 24 };
};

/** Larm (a) klockan är 10 eller senare lokal tid och ingen lyckad import finns i dag (en sen lyckad import släcker larmet) lokal tid när roboten är på, (b) senaste import fel, (c) rows_sent ≠ senaste exportens rader. runs: nyast först. */
export function catalogImportAlarms(m: Profile, runs: CatalogRun[], now: Date): string[] {
  const list: string[] = [];
  const mine = runs.filter(r => r.merchant_code === m.merchant_code);
  const imp = mine.find(r => r.kind === "import");
  const exp = mine.find(r => r.kind === "export");
  const today = localParts(now, m.timezone);
  if (m.catalog_robot_enabled && today.hour >= 10 && !mine.some(r => r.kind === "import" && r.status === "ok" && localParts(new Date(r.started_at), m.timezone).date === today.date))
    list.push("Roboten är aktiverad men ingen lyckad katalogimport har kommit i dag (gräns 10:00)");
  if (imp?.status === "fel") list.push(`Senaste katalogimporten misslyckades${imp.message ? ` — ${imp.message}` : ""}`);
  if (imp && exp && imp.rows != null && exp.rows != null && imp.rows !== exp.rows) list.push(`Importen skickade ${imp.rows} rader men senaste exporten hade ${exp.rows}`);
  return list;
}
