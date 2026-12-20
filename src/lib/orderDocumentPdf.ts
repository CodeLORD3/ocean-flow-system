import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { groupOrderRows } from "@/lib/orderLineGrouping";
import { customerAppendixTitle, slipGroups, slipDay, type SlipOrder } from "@/lib/customerOrderPackingSlip";
import { displayOrderWeek } from "@/lib/orderWeek";

export type OrderDocumentKind = "packing" | "delivery";
const nf = (value: unknown, decimals = 1) => Number(value ?? 0).toLocaleString("sv-SE", { maximumFractionDigits: decimals });

/** Data-based layout keeps long product names and notes intact across pages. */
export function buildOrderDocumentPdf(order: any, kind: OrderDocumentKind, customerOrders: readonly SlipOrder[] = []) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const delivery = kind === "delivery";
  const lines: any[] = order.shop_order_lines ?? [];
  const store = order.stores ?? {};
  let y = 18;
  const text = (value: string, bold = false, size = 10) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    for (const row of doc.splitTextToSize(value, 178) as string[]) {
      if (y > 274) { doc.addPage(); y = 18; }
      doc.text(row, 16, y);
      y += size * 0.45 + 1;
    }
  };
  text(delivery ? "Följesedel / Delivery Note" : "Grossist Packsedel / Packing Slip", true, 16);
  y += 3;
  text(store.name || "—", true, 12);
  for (const value of [store.address, store.city, store.phone]) if (value) text(String(value));
  text(`Order: ${displayOrderWeek(order)} · Nr: ${order.id?.slice(0, 8).toUpperCase() || "—"}`);
  text(`Leveransdatum: ${order.desired_delivery_date || "—"} · Orderdatum: ${order.created_at ? new Date(order.created_at).toLocaleDateString("sv-SE") : "—"}`);
  if (delivery) text(`Packad av: ${order.packer_name || "—"}`);
  if (order.notes) { y += 3; text("Anteckning från butiken / Notes", true); text(String(order.notes)); }
  y += 4;
  autoTable(doc, {
    startY: y,
    margin: { left: 16, right: 16, top: 18, bottom: 18 },
    head: [["Produkt / Product", "Kategori", "HS-kod", "Beställt", "Packat", "Enhet", ...(delivery ? ["Pris/enhet", "Radvärde"] : [])]],
    body: groupOrderRows(lines).flatMap((group) => [
      [{ content: `${group.category} (${group.lines.length} rader)`, colSpan: delivery ? 8 : 6, styles: { fontStyle: "bold" as const, halign: "left" as const } }],
      ...group.lines.map((line) => {
      const packed = Number(line.quantity_delivered ?? 0);
      const price = Number(line.products?.wholesale_price ?? 0);
      return [
        `${line.products?.name || "—"}${line.priority_note ? `\nAnteckning: ${line.priority_note}` : ""}`,
        group.category, line.products?.hs_code || "", nf(line.quantity_ordered),
        line.quantity_delivered == null || (!delivery && packed === 0) ? "" : nf(packed),
        line.unit || line.products?.unit || "kg", ...(delivery ? [nf(price, 2), nf(packed * price, 2)] : []),
      ];
    }),
    ]),
    styles: { font: "helvetica", fontSize: delivery ? 8 : 9, cellPadding: 2, overflow: "linebreak" },
    rowPageBreak: "avoid",
    columnStyles: { 0: { cellWidth: delivery ? 43 : 58 }, 3: { halign: "right" }, 4: { halign: "right" } },
    didDrawPage: ({ cursor }) => { if (cursor) y = cursor.y; },
  });
  y += 8;
  if (!delivery && customerOrders.length) {
    text(customerAppendixTitle(store.name || "Okänd butik", order.desired_delivery_date, customerOrders.length), true, 12);
    for (const [index, customer] of customerOrders.entries()) {
      // Measure the complete card before drawing, including wrapped notes and table rows.
      const renderCard = (target: jsPDF, top: number, scale: number, frame: boolean) => {
        let cursor = top + 6 * scale;
        const cardText = (value: string, bold = false, size = 10) => {
          target.setFont("helvetica", bold ? "bold" : "normal");
          target.setFontSize(size * scale);
          const rows = target.splitTextToSize(value, 168) as string[];
          for (const row of rows) {
            target.text(row, 21, cursor);
            cursor += (size * 0.45 + 1) * scale;
          }
        };
        cardText(`Kund ${index + 1} av ${customerOrders.length}`, true, 9);
        cardText(`KUND: ${customer.customerName}`, true, 16);
        cardText(customer.customerPhone ? `Telefon: ${customer.customerPhone}` : "Telefon saknas");
        cardText(`Ordernummer: ${customer.orderNumber}`, true);
        cardText(`Hämtdatum: ${slipDay(customer.wantedDate)}${customer.wantedTime ? ` kl. ${customer.wantedTime}` : ""}`);
        if (customer.note) { cardText("Kundens anteckning", true); cardText(customer.note); }
        if (customer.allergyNote) {
          const allergyTop = cursor - 4 * scale;
          cardText("ALLERGI", true, 12); cardText(customer.allergyNote, true);
          target.setLineWidth(0.5); target.rect(20, allergyTop, 170, cursor - allergyTop);
          cursor += 3 * scale;
        }
        autoTable(target, {
          startY: cursor + 2 * scale, margin: { left: 21, right: 21, top: 18, bottom: 18 },
          head: [["", "Produkt", "Mängd/enhet", "Packat"]],
          body: slipGroups(customer).flatMap(group => [
            [{ content: `${group.category} (${group.lines.length} rader)`, colSpan: 4, styles: { fontStyle: "bold" as const } }],
            ...group.lines.map(line => ["[ ]", `${line.name}${line.unlinked ? " (Ej kopplad)" : ""}${line.note ? `\nAnteckning: ${line.note}` : ""}`, `${nf(line.ordered)} ${line.unit}`, line.packed == null ? "" : `${nf(line.packed)} ${line.unit}`]),
          ]),
          styles: { font: "helvetica", fontSize: 9 * scale, cellPadding: 2 * scale, overflow: "linebreak" },
          columnStyles: { 0: { cellWidth: 9 }, 1: { cellWidth: 91 }, 2: { cellWidth: 35 }, 3: { cellWidth: 33 } },
          rowPageBreak: "avoid",
          didDrawCell: ({ section, column, cell }) => {
            if (section === "body" && column.index === 0 && cell.text[0] === "[ ]") {
              target.setFillColor(255, 255, 255); target.rect(cell.x, cell.y, cell.width, cell.height, "F");
              target.setDrawColor(70); target.setLineWidth(0.3);
              target.rect(cell.x + 2 * scale, cell.y + 2 * scale, 3 * scale, 3 * scale);
            }
          },
          didDrawPage: ({ cursor: tableCursor }) => { if (tableCursor) cursor = tableCursor.y; },
        });
        const bottom = cursor + 5 * scale;
        if (frame) {
          target.setDrawColor(20); target.setLineWidth(0.55);
          target.roundedRect(16, top, 178, bottom - top, 2, 2);
        }
        return bottom;
      };
      const measure = (scale: number) => renderCard(new jsPDF({ unit: "mm", format: [210, 4000] }), 18, scale, false) - 18;
      let scale = 1;
      let height = measure(scale);
      while (height > 255) { scale *= Math.min(0.95, 250 / height); height = measure(scale); }
      if (y + 4 + height > 279) { doc.addPage(); y = 18; }
      y = renderCard(doc, y + 4, scale, true) + 5;
    }
  }
  text(`Antal rader: ${lines.length}`);
  if (delivery) {
    const value = lines.reduce((sum, line) => sum + Number(line.quantity_delivered ?? 0) * Number(line.products?.wholesale_price ?? 0), 0);
    text(`Totalt ordervärde (kr): ${nf(value, 2)}`, true);
  }
  text("Antal kollin / Boxes: __________    Antal pallar / Pallets: __________");
  y += 6;
  text("Packad av: __________    Chaufför: __________    Mottagen av: __________");
  return doc;
}

export async function downloadOrderDocument(order: any, kind: OrderDocumentKind, customerOrders: readonly SlipOrder[] = []) {
  const blob = buildOrderDocumentPdf(order, kind, customerOrders).output("blob");
  const name = String(order.stores?.name || "order").replace(/[^\p{L}\p{N}._-]+/gu, "-");
  const filename = `${kind === "delivery" ? "foljesedel" : "packsedel"}-${name}-${order.id?.slice(0, 8) || displayOrderWeek(order)}.pdf`;
  const file = new File([blob], filename, { type: "application/pdf" });
  if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename }); return; }
    catch (error) { if ((error as DOMException).name === "AbortError") return; }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
