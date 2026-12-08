import jsPDF from "jspdf";
import QRCode from "qrcode";
import { drawIdentificationMark } from "@/lib/identificationMark";

import { formatMm, LABEL_FORMATS, LAYOUT_H, LAYOUT_MARGIN, LAYOUT_W, readLabelFormat, type LabelFormat } from "@/lib/labelFormat";

/**
 * Partietiketter för Zebra ZD421 i det valda etikettformatet (src/lib/labelFormat.ts),
 * stående, en etikett per sida, 100 % skala. Innehållet läggs ut för 102 × 105 mm
 * med 4 mm marginal, uppifrån. QR-koden innehåller partinummret, så en skanning
 * i lagret leder direkt till rätt parti. Ryms innehållet inte kastas ett fel.
 */

export interface LotLabel {
  lotNumber: string;
  productName: string;
  quantityKg?: number | null;
  catchArea?: string | null;
  vesselName?: string | null;
  bestBefore?: string | null;
  /** Hållbarhet efter öppnad förpackning, i dagar. */
  shelfLifeOpenDays?: number | null;
  supplierLotNumber?: string | null;
  /** Identifieringsmärke, exempelvis "SE 6742 EG". Skrivs som ovalt märke. */
  identificationMark?: string | null;
}

const M = LAYOUT_MARGIN;
const CW = LAYOUT_W - 2 * M;
const BOTTOM = LAYOUT_H - M;
const PT = 0.3528;
const lineH = (pt: number) => pt * PT * 1.2;

const nf = (v: number | null | undefined) =>
  v === null || v === undefined
    ? null
    : Number(v).toLocaleString("sv-SE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

async function qrDataUrl(value: string) {
  return QRCode.toDataURL(value, { margin: 0, width: 200, errorCorrectionLevel: "M" });
}

export async function buildLotLabelDoc(labels: LotLabel[], copiesPerLabel = 1, format: LabelFormat = LABEL_FORMATS["dymo-104x159"]) {
  const page: [number, number] = [format.widthMm, format.heightMm];
  const doc = new jsPDF({ unit: "mm", format: page, orientation: "portrait" });
  const noFit = (label: LotLabel) => new Error(`Partietiketten för ${label.lotNumber} ryms inte på etiketten ${formatMm(format)}. Kontrollera etikettens innehåll.`);
  let first = true;

  for (const label of labels) {
    const qr = await qrDataUrl(label.lotNumber);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    const title: string[] = doc.splitTextToSize(label.productName || "–", CW);
    if (title.length > 3) throw noFit(label);
    doc.setFontSize(16);
    const lotLines: string[] = doc.splitTextToSize(label.lotNumber, CW);
    const rows = [
      nf(label.quantityKg) ? `${nf(label.quantityKg)} kg` : null,
      label.catchArea,
      label.vesselName,
      label.bestBefore ? `Bäst före ${label.bestBefore}` : null,
      label.shelfLifeOpenDays ? `Öppnad: ${label.shelfLifeOpenDays} dagar` : null,
      label.supplierLotNumber ? `Lev.parti ${label.supplierLotNumber}` : null,
    ].filter(Boolean) as string[];

    // Layout: rubrik, partinummer, QR till vänster med raderna till höger; rader som inte ryms bredvid hamnar under QR-koden.
    const qrSize = 40, rowPt = 10.5, rowLine = lineH(rowPt);
    const qrY = M + title.length * lineH(14) + lotLines.length * lineH(16) + 1.5;
    const rightX = M + qrSize + 3, rightW = M + CW - rightX;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(rowPt);
    const placed: { lines: string[]; x: number; y: number }[] = [];
    let y = qrY, below = false;
    for (const row of rows) {
      const right: string[] = doc.splitTextToSize(row, rightW);
      if (!below && y + right.length * rowLine <= qrY + qrSize) {
        placed.push({ lines: right, x: rightX, y });
        y += right.length * rowLine;
        continue;
      }
      if (!below) { below = true; y = qrY + qrSize + 1.5; }
      const full: string[] = doc.splitTextToSize(row, CW);
      placed.push({ lines: full, x: M, y });
      y += full.length * rowLine;
    }
    const hasMark = !!label.identificationMark;
    const markY = Math.max(y, qrY + qrSize) + 1.5;
    const bottom = hasMark ? markY + 14.5 : Math.max(y, qrY + qrSize);
    if (bottom > BOTTOM) throw noFit(label);

    for (let c = 0; c < Math.max(1, copiesPerLabel); c++) {
      if (!first) doc.addPage(page, "portrait");
      first = false;
      doc.setTextColor(0);
      const lines = (ls: string[], x: number, top: number, step: number) =>
        ls.forEach((t, i) => doc.text(t, x, top + i * step, { baseline: "top" }));
      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      lines(title, M, M, lineH(14));
      doc.setFontSize(16);
      lines(lotLines, M, M + title.length * lineH(14), lineH(16));
      doc.addImage(qr, "PNG", M, qrY, qrSize, qrSize);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(rowPt);
      for (const p of placed) lines(p.lines, p.x, p.y, rowLine);
      if (hasMark) drawIdentificationMark(doc, M, markY, 24, 14.5, { markText: label.identificationMark });
    }
  }

  return doc;
}

/** Öppnar etiketterna i ny flik — därifrån skrivs de ut på Zebra ZD421. */
export async function openLotLabels(labels: LotLabel[], copiesPerLabel = 1) {
  const doc = await buildLotLabelDoc(labels, copiesPerLabel, await readLabelFormat());
  window.open(doc.output("bloburl") as any, "_blank");
}

export async function downloadLotLabels(labels: LotLabel[], copiesPerLabel = 1) {
  const doc = await buildLotLabelDoc(labels, copiesPerLabel, await readLabelFormat());
  doc.save(`partietiketter-${new Date().toISOString().slice(0, 10)}.pdf`);
}
