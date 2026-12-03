import QRCode from "qrcode";
import { lotUrl } from "@/lib/lotQrLabelPdf";

/**
 * Livsmedelsetikett direkt efter kokning: sidan Etiketter öppnas med det kokta partiet förifyllt.
 * Allt här är förifyllning. Bekräftelsen mot följesedeln och fångstområdets text lämnas alltid åt personalen.
 */

/** Sidan Etiketter med kokta partier i tur och ordning, ett i taget. */
export function cookedLabelsPath(lotIds: string[]): string {
  const ids = lotIds.filter(Boolean);
  return ids.length ? `/etiketter?partier=${ids.map(encodeURIComponent).join(",")}` : "/etiketter";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function lotIdsFromParam(value: string | null): string[] {
  return (value ?? "").split(",").map((s) => s.trim()).filter((s) => UUID.test(s)).slice(0, 50);
}

/** De sju redskapskategorierna i förordning (EU) nr 1379/2013, bilaga III, som i etikettverktyget. */
export const GEAR_CATEGORIES = ["Trålar", "Notar", "Nät/garn", "Ringnotar och sänkhåvar", "Krokar och linor", "Skrapor", "Tinor och fällor"] as const;

/** FAO:s redskapskoder (ISSCFG) som hör till exakt en kategori. Okända koder ger ingen kategori. */
const GEAR_BY_CODE: Record<string, (typeof GEAR_CATEGORIES)[number]> = {};
const add = (category: (typeof GEAR_CATEGORIES)[number], codes: string) => codes.split(" ").forEach((c) => { GEAR_BY_CODE[c] = category; });
add("Trålar", "TB TBB OTB PTB TBN TBS OTT OT PT TX TM OTM PTM");
add("Notar", "SB SDN SSC SPR SX SV");
add("Nät/garn", "GN GNS GND GNC GTR GTN GNF");
add("Ringnotar och sänkhåvar", "PS PS1 PS2 LA LN LNB LNS");
add("Krokar och linor", "LH LHP LHM LL LLS LLD LTL LX");
add("Skrapor", "DRB DRH");
add("Tinor och fällor", "FPO FPN FYK FSN FWR FAR FIX");

/**
 * Partiernas redskap är fritext ("Trål", "Fångad med Trål", "Tinor (FPO)" …). Bara texter som entydigt hör till
 * en kategori står här; allt annat (t.ex. "Handplockat", "havsfiskar", "Övrigt / Okänt") ger ingen kategori.
 */
const GEAR_BY_TEXT: Record<string, (typeof GEAR_CATEGORIES)[number]> = {};
const addText = (category: (typeof GEAR_CATEGORIES)[number], ...texts: string[]) => texts.forEach((t) => { GEAR_BY_TEXT[t] = category; });
GEAR_CATEGORIES.forEach((c) => addText(c, c.toLowerCase()));
addText("Trålar", "trål", "trålar", "andra trålar", "andra trålar (ej specificerade)");
addText("Nät/garn", "nät/garn", "nät och insnärjningsnät");
addText("Krokar och linor", "krok/lina", "krokar/linor", "linor och krok", "krokfångad", "krokar och revar (ej specificerade)");
addText("Tinor och fällor", "tina/fälla", "tinor", "tinor/fällor", "bur", "burar", "mjärdar/burar");

function normalizeGearText(text: string): { text: string; code?: string } {
  let t = text.trim().toLowerCase().replace(/\s*\/\s*/g, "/").replace(/\s+/g, " ");
  t = t.replace(/^fångad med /, "");
  const m = t.match(/^(.*?)\s*\(([a-z]{2,3}\d?)\)$/);
  return m ? { text: m[1].trim(), code: m[2].toUpperCase() } : { text: t };
}

/**
 * Redskapskategori bara vid entydig träff: i första hand partiets FAO-kod, i andra hand partiets redskapstext
 * (med kod i parentes). Motstridiga uppgifter eller okänd text ger tom sträng, aldrig en gissning.
 */
export function gearCategoryForLot(code: string | null | undefined, text: string | null | undefined): string {
  const fromCode = code ? GEAR_BY_CODE[code.trim().toUpperCase()] : undefined;
  const n = text && text.trim() ? normalizeGearText(text) : null;
  const textCode = n?.code ? GEAR_BY_CODE[n.code] : undefined;
  const textName = n?.text ? GEAR_BY_TEXT[n.text] : undefined;
  if (n?.code && !textCode) return fromCode && !textName ? fromCode : "";
  if (textCode && textName && textCode !== textName) return "";
  const fromText = textCode ?? textName;
  if (fromCode && fromText && fromCode !== fromText) return "";
  return fromCode ?? fromText ?? "";
}

/** Produktionsmetod ur partiet. Stavningen "Fangad" och "Havsfiskad" läses som fångad. Annat ger null. */
export function productionMethodOf(value: string | null | undefined): "Fångad" | "Odlad" | null {
  const t = (value ?? "").trim().toLowerCase().replace(/å/g, "a");
  if (/^(fangad|havsfiskad|vildfangad)\b/.test(t)) return "Fångad";
  if (/^odlad\b/.test(t)) return "Odlad";
  return null;
}

export interface LotOriginInput {
  lot_number: string; production_method: string | null; catch_area: string | null;
  fishing_gear: string | null; fishing_gear_code: string | null;
}
export interface LotOrigin { metod: "Fångad" | "Odlad" | null; omrade: string; redskap: string; stopp: string | null }

/**
 * Det som skrivs ut för fisk och skaldjur, låst till partiet. Fångad vara kräver fångstområde och redskap,
 * odlad vara produktionsmetod och odlingsland. Saknas något stoppas utskriften med ett meddelande om exakt vad.
 */
export function labelOriginFromLot(lot: LotOriginInput, needsGear = true): LotOrigin {
  const metod = productionMethodOf(lot.production_method);
  const omrade = (lot.catch_area ?? "").trim();
  const nr = lot.lot_number;
  const tail = " Hämta uppgiften från följesedeln och komplettera partiet.";
  if (!metod) {
    const raw = (lot.production_method ?? "").trim();
    return { metod, omrade, redskap: "", stopp: raw
      ? `Parti ${nr} har produktionsmetoden ”${raw}”, som inte är fångad eller odlad.${tail}`
      : `Parti ${nr} saknar produktionsmetod (fångad eller odlad).${tail}` };
  }
  const saknas: string[] = [];
  if (!omrade) saknas.push(metod === "Odlad" ? "odlingsland" : "fångstområde");
  let redskap = "";
  if (metod === "Fångad" && needsGear) {
    redskap = gearCategoryForLot(lot.fishing_gear_code, lot.fishing_gear);
    const raw = [lot.fishing_gear, lot.fishing_gear_code].filter((x) => x && x.trim()).join(" ");
    if (!redskap && raw) {
      return { metod, omrade, redskap, stopp: `Parti ${nr} har redskapet ”${raw}”, som inte säkert kan översättas till en redskapskategori${saknas.length ? ` och saknar ${saknas.join(" och ")}` : ""}.${tail}` };
    }
    if (!redskap) saknas.push("redskap");
  }
  return { metod, omrade, redskap, stopp: saknas.length ? `Parti ${nr} saknar ${saknas.join(" och ")}.${tail}` : null };
}

/** Minsta QR-storlek på etiketten, tyst zon inräknad. */
export const QR_MIN_MM = 18;
const DPI = 300;

/**
 * QR-kod till partiets sida (samma adress som partietiketten), ritad med ett helt antal
 * skrivarpunkter per modul så att den blir skarp i 300 dpi. Returnerar bild och bredd i mm.
 */
export async function lotQrImage(lotId: string): Promise<{ dataUrl: string; mm: number; url: string }> {
  const url = lotUrl(lotId);
  const margin = 4;
  const modules = QRCode.create(url, { errorCorrectionLevel: "M" }).modules.size + 2 * margin;
  const scale = Math.ceil((QR_MIN_MM / 25.4) * DPI / modules);
  const dataUrl = await QRCode.toDataURL(url, { errorCorrectionLevel: "M", margin, scale, color: { dark: "#000000", light: "#ffffff" } });
  return { dataUrl, mm: Math.round(((modules * scale) / DPI) * 25.4 * 100) / 100, url };
}
