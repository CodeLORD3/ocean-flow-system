/**
 * Regler för inköpens morgonrutin (inkop-morgonrutin). Ren logik så att den
 * kan testas utan databas.
 *
 * Stockholmsinköpen och grönsaksleverantörerna hanteras manuellt och rörs
 * inte. Rapporterna saknar i dag legal_entity_id och store_id, så kriteriet
 * är leverantörens namn och filnamnet.
 */
const SKIP_SUPPLIERS: { pattern: RegExp; label: string }[] = [
  { pattern: /gr[öo]nsakshallen/i, label: "Grönsakshallen" },
  { pattern: /paca\s*gr[öo]nt/i, label: "PACAGrönt" },
];
const SKIP_FILE = /(stockholm|[åa]lsten|kungsholmen)/i;

export const INKOPSLAGER_ID = "bc20731d-aacc-448f-a988-8a36bfac9735";

export function assertInkopslager(location: { id: string; active: boolean | null; location_type: string | null } | null): void {
  if (!location || location.id !== INKOPSLAGER_ID) throw new Error("Morgonrutinens Inköpslager saknas.");
  if (location.active !== true) throw new Error("Morgonrutinens Inköpslager är inte aktivt.");
  if (location.location_type !== "inkopslager") throw new Error("Morgonrutinens Inköpslager har fel lagertyp, inkopslager krävs.");
}

export interface MorningReport {
  file_name?: string | null;
  supplier_name?: string | null;
  supplier_name_raw?: string | null;
  supplier_currency?: string | null;
  source_currency?: string | null;
  entity_currency?: string | null;
}

/** Orsak att hoppa över rapporten, eller null när den ska bekräftas och bokföras. */
export function morningSkipReason(r: MorningReport): string | null {
  const names = [r.supplier_name, r.supplier_name_raw].filter(Boolean).join(" ");
  const sup = SKIP_SUPPLIERS.find((s) => s.pattern.test(names));
  if (sup) return `Leverantören ${sup.label} hanteras manuellt`;
  const file = String(r.file_name ?? "").normalize("NFC");
  const hit = file.match(SKIP_FILE);
  if (hit) return `Filnamnet innehåller ${hit[1]} (Stockholm hanteras manuellt)`;
  const entity = String(r.entity_currency || "SEK").toUpperCase();
  const cur = String(r.source_currency || r.supplier_currency || entity).toUpperCase();
  if (cur !== entity) return `Leverantören fakturerar i ${cur}, växelkurs måste anges manuellt`;
  return null;
}

/** Stockholmstimmen, för att bara köra 08:20 både sommar och vinter. */
export function stockholmHour(now = new Date()): number {
  return Number(
    new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", hour: "2-digit", hour12: false }).format(now),
  );
}

export function morningStatus(errors: number, done: number): "ok" | "fel" | "delvis" {
  if (errors === 0) return "ok";
  return done > 0 ? "delvis" : "fel";
}

/** Äldre än gränsen, inte exakt 20 minuter, räknas som avbruten. */
export function morningStaleCutoff(now = new Date()): string {
  return new Date(now.getTime() - 20 * 60 * 1000).toISOString();
}
