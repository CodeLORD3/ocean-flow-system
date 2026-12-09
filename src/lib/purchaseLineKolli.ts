/**
 * Kolli och partinummer från följesedlar. Caisa: båda ska ALLTID följa med.
 * Står uppgiften i dokumentet men kunde inte läsas ut flaggas raden
 * ("Kolli saknas" / "Parti saknas") i stället för att tyst bli tom.
 */
import { cleanLotNumbers } from "@/lib/lotNumbers";

export interface KolliFields {
  kolli: number | null;
  kolli_saknas: boolean;
  parti_saknas: boolean;
}

export function parseKolli(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(String(value).replace(/[^\d.,-]/g, "").replace(",", "."));
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n);
}

/** Tolkade fält för en rad. `kolli_printed`/`lots_printed` = står i dokumentet. */
export function kolliFieldsFromParsed(p: {
  kolli?: unknown;
  kolli_printed?: boolean | null;
  lot_numbers?: unknown;
  lots_printed?: boolean | null;
}): KolliFields {
  const kolli = parseKolli(p.kolli);
  const lots = cleanLotNumbers(p.lot_numbers as any);
  return {
    kolli,
    kolli_saknas: kolli === null && p.kolli_printed === true,
    parti_saknas: lots.length === 0 && p.lots_printed === true,
  };
}

/** Summa kolli för en rapport; null-rader räknas inte. */
export function sumKolli(lines: { kolli?: number | null }[]): number {
  return lines.reduce((s, l) => s + (Number(l.kolli) || 0), 0);
}
