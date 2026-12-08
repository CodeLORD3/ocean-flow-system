import jsPDF from "jspdf";

import { formatMm, LABEL_FORMATS, LAYOUT_H, LAYOUT_MARGIN, LAYOUT_W, readLabelFormat, type LabelFormat } from "@/lib/labelFormat";

/**
 * Packetiketter för kundbeställningar, Zebra ZD421, i det valda etikettformatet
 * (src/lib/labelFormat.ts), stående, en etikett per vägd rad, 100 % skala.
 * Innehållet läggs ut för 102 × 105 mm med 4 mm marginal, uppifrån: produkt,
 * vägd vikt, pris per enhet, totalpris, packdatum, bäst före, parti och stapelrad.
 */

const M = LAYOUT_MARGIN;
const CW = LAYOUT_W - 2 * M;
const BOTTOM = LAYOUT_H - M;
const lineH = (pt: number) => pt * 0.3528 * 1.2;

export interface PackLabel {
  productName: string;
  weightKg: number;
  unit: string;
  pricePerUnit: number | null;
  total: number | null;
  packedDate: string;
  bestBefore?: string | null;
  /** Hållbarhet efter öppnad förpackning, i dagar. */
  shelfLifeOpenDays?: number | null;
  lotNumber?: string | null;
  barcode?: string | null;
  /** Butikens valuta, t.ex. "CHF" för Zollikon. Standard "kr" (SEK). */
  currency?: string;
}

const nf = (v: number, d = 2) =>
  Number(v).toLocaleString("sv-SE", { minimumFractionDigits: d, maximumFractionDigits: d });

/** Enkel streckkodsliknande stapelrad utifrån teckenkoder (läsbar för Zebra ZD421). */
function drawBars(doc: jsPDF, value: string, x: number, y: number, w: number, h: number) {
  const chars = value.replace(/[^0-9A-Za-z]/g, "").slice(0, 20) || "0";
  const unit = w / (chars.length * 4);
  let cx = x;
  doc.setFillColor(0, 0, 0);
  for (const ch of chars) {
    const code = ch.charCodeAt(0) % 4;
    for (let i = 0; i < 4; i++) {
      if ((code + i) % 2 === 0) doc.rect(cx, y, unit * 0.6, h, "F");
      cx += unit;
    }
  }
}

export function buildPackLabelDoc(labels: PackLabel[], format: LabelFormat = LABEL_FORMATS["dymo-104x159"]) {
  const page: [number, number] = [format.widthMm, format.heightMm];
  const doc = new jsPDF({ unit: "mm", format: page, orientation: "portrait" });
  let first = true;

  for (const l of labels) {
    const noFit = new Error(`Packetiketten för ${l.productName} ryms inte på etiketten ${formatMm(format)}. Kontrollera etikettens innehåll.`);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    const title: string[] = doc.splitTextToSize(l.productName || "–", CW);
    if (title.length > 3) throw noFit;
    doc.setFontSize(20);
    const weight: string[] = doc.splitTextToSize(`${nf(l.weightKg, 3)} ${l.unit}`, CW);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11.5);
    const prices: string[] = [
      l.pricePerUnit != null ? `${nf(l.pricePerUnit)} ${l.currency || "kr"}/${l.unit}` : null,
      l.total != null ? `${nf(l.total)} ${l.currency || "kr"}` : null,
    ].filter((t): t is string => !!t).flatMap((t) => doc.splitTextToSize(t, CW));
    doc.setFontSize(10);
    const meta: string[] = [
      `Packat ${l.packedDate}`,
      l.bestBefore ? `Bäst före ${l.bestBefore}` : null,
      l.shelfLifeOpenDays ? `Öppnad ${l.shelfLifeOpenDays} d` : null,
      l.lotNumber ? `Parti ${l.lotNumber}` : null,
    ].filter((t): t is string => !!t).flatMap((t) => doc.splitTextToSize(t, CW));

    const yWeight = M + title.length * lineH(14) + 1;
    const yPrices = yWeight + weight.length * lineH(20) + 1;
    const yMeta = yPrices + prices.length * lineH(11.5) + 1;
    const yBars = yMeta + meta.length * lineH(10) + 1.5;
    if (yBars + 10 > BOTTOM) throw noFit;

    if (!first) doc.addPage(page, "portrait");
    first = false;
    doc.setTextColor(0);
    const lines = (ls: string[], top: number, step: number) => ls.forEach((t, i) => doc.text(t, M, top + i * step, { baseline: "top" }));
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    lines(title, M, lineH(14));
    doc.setFontSize(20);
    lines(weight, yWeight, lineH(20));
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11.5);
    lines(prices, yPrices, lineH(11.5));
    doc.setFontSize(10);
    lines(meta, yMeta, lineH(10));
    drawBars(doc, l.barcode || l.lotNumber || l.productName, M, yBars, CW, 10);
  }

  return doc;
}

export async function printPackLabels(labels: PackLabel[]) {
  if (labels.length === 0) return;
  const doc = buildPackLabelDoc(labels, await readLabelFormat());
  const url = doc.output("bloburl");
  window.open(url as unknown as string, "_blank");
}
