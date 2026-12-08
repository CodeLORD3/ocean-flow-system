import jsPDF from "jspdf";
import QRCode from "qrcode";
import JsBarcode from "jsbarcode";

import { formatMm, LAYOUT_H, LAYOUT_MARGIN, LAYOUT_W, readLabelFormat, type LabelFormat, LABEL_FORMATS } from "@/lib/labelFormat";

/**
 * Partietikett för Zebra ZD421, i det valda etikettformatets exakta mått
 * (src/lib/labelFormat.ts). En stående etikett per sida, utskrift i 100 % skala.
 * Innehållet läggs ut för 102 × 105 mm med 4 mm marginal, uppifrån; på högre
 * etiketter blir resten tomt. QR-koden länkar till partiets sida på den publicerade adressen.
 */
export const LABEL_W = LAYOUT_W;
export const LABEL_H = LAYOUT_H;
const MARGIN = LAYOUT_MARGIN;
const CONTENT_W = LABEL_W - 2 * MARGIN;
/** Storlekar i dagens (62 mm) mått; skalas med faktor 1,30 och stegvis ned till 1,00 om innehållet inte ryms. */
const BASE = { qr: 26, barcode: 9, body: 7.5, bodyLine: 3.1, title: 13, titleLine: 4.8, weight: 16, weightStep: 8, gap: 1, qrGap: 2 };
const FACTORS = [1.3, 1.25, 1.2, 1.15, 1.1, 1.05, 1];
type Sizes = typeof BASE;
const scaled = (k: number): Sizes => Object.fromEntries(Object.entries(BASE).map(([key, v]) => [key, v * k])) as Sizes;

/** Publicerad adress, aldrig förhandsvisningen. */
export const PUBLIC_APP_URL = "https://makrilltrade.com";

export interface LotLabel {
  lotId: string;
  lotNumber: string;
  productName: string;
  species?: string | null;
  latinName?: string | null;
  catchArea?: string | null;
  fishingGear?: string | null;
  /** "Tillverkat" eller "Mottaget". */
  dateLabel?: string | null;
  date?: string | null;
  weightKg?: number | null;
  bestBefore?: string | null;
  /** Leverantör eller "Egen tillverkning FSAB". */
  origin?: string | null;
}

const kg1 = (n: number) => Number(n).toLocaleString("sv-SE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const svDate = (d: string) => new Date(d).toLocaleDateString("sv-SE");

export const lotUrl = (lotId: string) => `${PUBLIC_APP_URL}/lot/${lotId}`;

/** Vector bars stay sharp at 100 %; include ten-module quiet zones at both ends. */
function code128(value: string): string {
  const encoded: { encodings?: { data: string }[] } = {};
  JsBarcode(encoded, value, { format: "CODE128", displayValue: false, margin: 0 });
  const bars = encoded.encodings?.map((encoding) => encoding.data).join("");
  if (!bars) throw new Error("Partinumret kunde inte kodas som Code 128.");
  return bars;
}

function drawCode128(doc: jsPDF, bars: string, y: number, height: number) {
  const moduleW = CONTENT_W / (bars.length + 20);
  doc.setFillColor(0, 0, 0);
  for (let i = 0; i < bars.length; i++) {
    if (bars[i] !== "1") continue;
    const start = i;
    while (bars[i + 1] === "1") i++;
    doc.rect(MARGIN + (start + 10) * moduleW, y, (i - start + 1) * moduleW, height, "F");
  }
}

/** Measure every line before drawing; never silently truncate traceability data. */
function labelLayout(doc: jsPDF, l: LotLabel, z: Sizes) {
  const QR_SIZE = z.qr, BARCODE_H = z.barcode, BODY_PT = z.body, BODY_LINE = z.bodyLine, TITLE_LINE = z.titleLine;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(z.title);
  const title: string[] = doc.splitTextToSize(l.productName || "–", CONTENT_W);
  doc.setFont("helvetica", "italic");
  doc.setFontSize(BODY_PT);
  const speciesText = [l.species, l.latinName].filter(Boolean).join(" · ");
  const species: string[] = speciesText ? doc.splitTextToSize(speciesText, CONTENT_W) : [];
  const qrY = MARGIN + title.length * TITLE_LINE + species.length * BODY_LINE + z.gap;
  doc.setFont("helvetica", "normal");
  const footer: string[] = [
    l.catchArea ? `Fångst: ${l.catchArea}` : null,
    l.fishingGear ? `Redskap: ${l.fishingGear}` : null,
    l.origin,
  ].filter((text): text is string => !!text).flatMap((text) => doc.splitTextToSize(text, CONTENT_W));
  const lotY = qrY + QR_SIZE + z.gap + BODY_LINE;
  const barcodeY = lotY + z.gap;
  const footerY = barcodeY + BARCODE_H + z.gap;
  const bottom = footerY + footer.length * BODY_LINE;
  doc.setFont("courier", "bold");
  doc.setFontSize(BODY_PT);
  const fits = doc.getTextWidth(l.lotNumber) <= CONTENT_W && bottom <= LABEL_H - MARGIN;
  return fits ? { title, species, qrY, lotY, barcodeY, footerY, footer } : null;
}

/** Största faktorn som innehållet ryms med; aldrig under dagens storlekar. */
function fitLayout(doc: jsPDF, l: LotLabel, format: LabelFormat) {
  for (const k of FACTORS) {
    const z = scaled(k);
    const layout = labelLayout(doc, l, z);
    if (layout) return { layout, z };
  }
  throw new Error(`Partietiketten för ${l.lotNumber} ryms inte på etiketten ${formatMm(format)}. Förkorta inte spårbarhetsuppgifterna; kontrollera etikettens innehåll.`);
}

/** Skapar PDF:en. copies = antal exemplar av varje etikett. */
export async function buildLotLabelPdf(labels: LotLabel[], copies = 1, format: LabelFormat = LABEL_FORMATS["dymo-104x159"]): Promise<jsPDF> {
  const page: [number, number] = [format.widthMm, format.heightMm];
  const doc = new jsPDF({ unit: "mm", format: page, orientation: "portrait" });
  const n = Math.max(1, Math.floor(copies));
  let first = true;
  for (const l of labels) {
    const { layout, z } = fitLayout(doc, l, format);
    const QR_SIZE = z.qr, BODY_PT = z.body, BODY_LINE = z.bodyLine, TITLE_LINE = z.titleLine;
    const qr = await QRCode.toDataURL(lotUrl(l.lotId), { margin: 4, width: 600, errorCorrectionLevel: "M" });
    const bc = code128(l.lotNumber);
    for (let c = 0; c < n; c++) {
      if (!first) doc.addPage(page, "portrait");
      first = false;
      doc.setTextColor(0);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(z.title);
      const textLines = (lines: string[], x: number, top: number, step: number) => {
        for (let i = 0; i < lines.length; i++) doc.text(lines[i], x, top + i * step, { baseline: "top" });
      };
      textLines(layout.title, MARGIN, MARGIN, TITLE_LINE);
      if (layout.species.length) {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(BODY_PT);
        textLines(layout.species, MARGIN, MARGIN + layout.title.length * TITLE_LINE, BODY_LINE);
      }
      doc.addImage(qr, "PNG", MARGIN, layout.qrY, QR_SIZE, QR_SIZE);
      const rightX = MARGIN + QR_SIZE + z.qrGap;
      const rightW = LABEL_W - MARGIN - rightX;
      let rightY = layout.qrY;
      if (l.weightKg != null) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(z.weight);
        const weight = `${kg1(l.weightKg)} kg`;
        while (doc.getTextWidth(weight) > rightW && doc.getFontSize() > BODY_PT) doc.setFontSize(doc.getFontSize() - 0.25);
        if (doc.getTextWidth(weight) > rightW) throw new Error("Vikten ryms inte på partietiketten.");
        doc.text(weight, rightX, rightY, { baseline: "top" });
        rightY += z.weightStep;
      }
      const dateBlock = (caption: string, date: string, bold: boolean) => {
        doc.setFont("helvetica", bold ? "bold" : "normal");
        doc.setFontSize(BODY_PT);
        doc.text(caption, rightX, rightY, { baseline: "top" });
        doc.text(svDate(date), rightX, rightY + BODY_LINE, { baseline: "top" });
        rightY += 2 * BODY_LINE + z.gap;
      };
      if (l.bestBefore) dateBlock("Bäst före", l.bestBefore, true);
      if (l.date) dateBlock(l.dateLabel || "Datum", l.date, false);
      doc.setFont("courier", "bold");
      doc.setFontSize(BODY_PT);
      doc.text(l.lotNumber, LABEL_W / 2, layout.lotY, { align: "center" });
      drawCode128(doc, bc, layout.barcodeY, z.barcode);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(BODY_PT);
      textLines(layout.footer, MARGIN, layout.footerY, BODY_LINE);
    }
  }
  return doc;
}

export async function printLotLabels(labels: LotLabel[], copies = 1) {
  if (!labels.length) throw new Error("Inga etiketter att skriva ut.");
  const doc = await buildLotLabelPdf(labels, copies, await readLabelFormat());
  doc.autoPrint();
  const url = doc.output("bloburl") as unknown as string;
  const w = window.open(url, "_blank");
  if (!w) throw new Error("Webbläsaren stoppade utskriftsfönstret. Tillåt popupfönster för Makrill och försök igen.");
}

const ENTITY_SHORT: Record<string, string> = { "fsab-se": "FSAB", "de-no1": "DE No.1" };

/** Hämtar partiets uppgifter och bygger etikettdata. */
export async function loadLotLabel(lotId: string, weightKg?: number | null): Promise<LotLabel> {
  const { supabase } = await import("@/integrations/supabase/client");
  const { data, error } = await supabase
    .from("lots")
    .select("id, lot_number, commercial_name, latin_name, catch_area, fishing_gear, best_before, produced_on, created_at, quantity_kg, legal_entity_id, suppliers(name), products(name)")
    .eq("id", lotId)
    .maybeSingle();
  if (error || !data) throw new Error("Partiet hittades inte");
  const l: any = data;
  let received: string | null = null;
  if (!l.produced_on) {
    const { data: d } = await supabase
      .from("incoming_delivery_lines")
      .select("incoming_deliveries(received_date)")
      .eq("lot_id", lotId)
      .limit(1);
    received = (d as any)?.[0]?.incoming_deliveries?.received_date ?? null;
  }
  const own = !!l.produced_on;
  const entity = ENTITY_SHORT[l.legal_entity_id ?? "fsab-se"] ?? (l.legal_entity_id?.includes("compon") ? "Componia" : "FSAB");
  return {
    lotId: l.id,
    lotNumber: l.lot_number,
    productName: l.products?.name || l.commercial_name || "",
    species: l.commercial_name && l.commercial_name !== l.products?.name ? l.commercial_name : null,
    latinName: l.latin_name,
    catchArea: l.catch_area,
    fishingGear: l.fishing_gear,
    dateLabel: own ? "Tillverkat" : "Mottaget",
    date: own ? l.produced_on : received ?? (l.created_at ? String(l.created_at).slice(0, 10) : null),
    weightKg: weightKg ?? l.quantity_kg,
    bestBefore: l.best_before,
    origin: own ? `Egen tillverkning ${entity}` : l.suppliers?.name ? `Leverantör: ${l.suppliers.name}` : null,
  };
}

/** Hämtar partiets uppgifter och skriver ut etiketten i valfritt antal. */
export async function printLotLabelById(lotId: string, weightKg?: number | null, copies = 1) {
  await printLotLabels([await loadLotLabel(lotId, weightKg)], copies);
}

/** Skriver ut flera partier, med eget antal exemplar per parti. */
export async function printLotLabelsByIds(items: { lotId: string; weightKg?: number | null; copies: number }[]) {
  const labels: LotLabel[] = [];
  for (const it of items) {
    const l = await loadLotLabel(it.lotId, it.weightKg);
    for (let i = 0; i < Math.max(1, it.copies); i++) labels.push(l);
  }
  await printLotLabels(labels, 1);
}
