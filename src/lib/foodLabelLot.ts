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
 * Redskapskategori bara vid entydig träff: partiets FAO-kod i listan ovan, annars partiets redskapstext
 * som exakt (utan hänsyn till versaler) är en av de sju kategorierna. Allt annat lämnas tomt.
 */
export function gearCategoryForLot(code: string | null | undefined, text: string | null | undefined): string {
  const fromCode = code ? GEAR_BY_CODE[code.trim().toUpperCase()] : undefined;
  const t = (text ?? "").trim().toLowerCase();
  const fromText = t ? GEAR_CATEGORIES.find((c) => c.toLowerCase() === t) : undefined;
  if (fromCode && fromText && fromCode !== fromText) return "";
  return fromCode ?? fromText ?? "";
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
