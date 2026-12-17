import { Fragment, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Download, Printer } from "lucide-react";
import { downloadOrderDocument } from "@/lib/orderDocumentPdf";
import { toast } from "sonner";
import { groupOrderRows } from "@/lib/orderLineGrouping";
import { displayOrderWeek } from "@/lib/orderWeek";

interface DeliveryNoteProps {
  order: any;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function DeliveryNote({ order, open, onOpenChange }: DeliveryNoteProps) {
  const printRef = useRef<HTMLDivElement>(null);

  if (!order) return null;

  const lines = order.shop_order_lines || [];
  const groups = groupOrderRows<any>(lines);
  const storeName = order.stores?.name || "—";
  const storeAddress = order.stores?.address || "";
  const storePhone = order.stores?.phone || "";
  const storeCity = order.stores?.city || "";
  const orderDate = order.created_at
    ? new Date(order.created_at).toLocaleDateString("sv-SE")
    : "—";
  const deliveryDate = order.desired_delivery_date || "—";
  const packerName = order.packer_name || "—";

  const totalValue = lines.reduce((sum: number, l: any) => {
    return sum + (l.quantity_delivered || 0) * (l.products?.wholesale_price || 0);
  }, 0);

  const totalWeight = lines.reduce((sum: number, l: any) => {
    const qty = l.quantity_delivered || 0;
    const weight = l.products?.weight_per_piece || 0;
    return sum + qty * weight;
  }, 0);

  const handlePrint = () => {
    const content = printRef.current;
    if (!content) return;

    const printWindow = window.open("", "_blank", "width=800,height=600");
    if (!printWindow) {
      toast.error("Utskriftsfönstret blockerades. Tillåt popup-fönster eller välj Ladda ner PDF.");
      return;
    }

    printWindow.document.write(`
      <html>
        <head>
          <title>Följesedel — ${storeName} — v.${displayOrderWeek(order)}</title>
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: 'Segoe UI', Arial, sans-serif; padding: 0; color: #111; font-size: 15px; }
            @media print {
              body { padding: 0; margin: 0; }
              @page { margin: 18mm 16mm; size: A4; }
            }
          </style>
        </head>
        <body>
          ${content.innerHTML}
        </body>
      </html>
    `);
    printWindow.document.close();
    const startPrint = () => { printWindow.focus(); printWindow.print(); };
    if (printWindow.document.readyState === "complete") startPrint();
    else printWindow.addEventListener("load", startPrint, { once: true });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto p-0">
        <DialogHeader className="px-6 pt-5 pb-0">
          <DialogTitle className="text-sm font-heading flex items-center gap-2">
            <Printer className="h-4 w-4" /> Följesedel — {storeName}
          </DialogTitle>
        </DialogHeader>

        <div className="px-6 pb-2">
          <div ref={printRef}>
            <div style={{ fontFamily: "'Segoe UI', Arial, sans-serif", fontSize: 15, color: "#111", display: "flex", flexDirection: "column", minHeight: "920px", maxWidth: "700px", margin: "0 auto", padding: "0 8px" }}>

              {/* Header */}
              <div style={{ textAlign: "center", borderBottom: "3px solid #111", paddingBottom: 10, marginBottom: 16 }}>
                <div style={{ fontSize: 23, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase" }}>
                  Följesedel / Delivery Note
                </div>
                <div style={{ fontSize: 15, color: "#666", marginTop: 2 }}>Grossist Leverans</div>
              </div>

              {/* Info grid */}
              <div style={{ display: "flex", gap: 24, marginBottom: 16 }}>
                <div style={{ flex: 1 }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <tbody>
                      {([
                        ["Kund / Customer", storeName],
                        ["Adress / Address", storeAddress],
                        ["Stad / City", storeCity],
                        ["Telefon / Phone", storePhone],
                      ] as [string, string][]).map(([label, value]) => (
                        <tr key={label}>
                          <td style={{ padding: "3px 6px 3px 0", fontWeight: 600, fontSize: 15, color: "#444", whiteSpace: "nowrap", width: 140 }}>{label}</td>
                          <td style={{ padding: "3px 0", borderBottom: "1px solid #ccc", fontSize: 16 }}>{value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div style={{ flex: 1 }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <tbody>
                      {([
                        ["Följesedel nr", order.id?.slice(0, 8).toUpperCase()],
                        ["Order / Vecka", displayOrderWeek(order)],
                        ["Leveransdatum", deliveryDate],
                        ["Orderdatum", orderDate],
                        ["Packad av", packerName],
                      ] as [string, string][]).map(([label, value]) => (
                        <tr key={label}>
                          <td style={{ padding: "3px 6px 3px 0", fontWeight: 600, fontSize: 15, color: "#444", whiteSpace: "nowrap", width: 140 }}>{label}</td>
                          <td style={{ padding: "3px 0", borderBottom: "1px solid #ccc", fontSize: 16 }}>{value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Notes — överst så de aldrig missas */}
              {order.notes && (
                <div style={{ marginTop: 10, border: "3px solid #111", borderRadius: 4, padding: "8px 10px" }}>
                  <div style={{ fontWeight: 800, fontSize: 15, textTransform: "uppercase", marginBottom: 4 }}>Anteckning från butiken / Notes</div>
                  <div style={{ fontSize: 17, whiteSpace: "pre-wrap" }}>{order.notes}</div>
                </div>
              )}

              {/* Product table — flex-grow to fill A4 space */}
              <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 8 }}>
                <thead>
                  <tr style={{ background: "#222", color: "#fff" }}>
                    {["Produkt / Product", "Kategori", "HS-kod", "Beställt", "Packat", "Enhet", "Pris/enhet", "Radvärde"].map((h, i) => (
                      <th key={h} style={{
                        padding: "5px 4px",
                        fontSize: 13,
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: 0.5,
                        textAlign: i >= 3 ? "right" : "left",
                        borderRight: i < 7 ? "1px solid #444" : "none",
                      }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {groups.map((group) => <Fragment key={group.category}>
                      <tr style={{ breakAfter: "avoid" }}><th colSpan={8} scope="rowgroup" className="bg-muted text-foreground" style={{ textAlign: "left", padding: "8px 4px", fontWeight: 700, borderTop: "2px solid", borderBottom: "1px solid" }}>{group.category} ({group.lines.length} rader)</th></tr>
                    {group.lines.map((line: any, idx: number) => {
                    const packed = line.quantity_delivered || 0;
                    const price = line.products?.wholesale_price || 0;
                    const lineVal = packed * price;
                    return (
                      <tr key={line.id} style={{ background: idx % 2 === 0 ? "#fff" : "#f7f7f7" }}>
                       <td style={{ padding: "4px", borderBottom: "1px solid #ddd", fontSize: 15, fontWeight: 500 }}>
                          {line.products?.name || "—"}
                          {line.priority_note && (
                            <div style={{ fontStyle: "italic", fontWeight: 600, fontSize: 14, marginTop: 2, whiteSpace: "pre-wrap", borderLeft: "3px solid #111", paddingLeft: 6 }}>
                              Anteckning: {line.priority_note}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: "4px", borderBottom: "1px solid #ddd", fontSize: 14, color: "#555" }}>
                          {line.products?.category || "—"}
                        </td>
                        <td style={{ padding: "4px", borderBottom: "1px solid #ddd", fontSize: 14, color: "#555" }}>
                          {line.products?.hs_code || ""}
                        </td>
                        <td style={{ padding: "4px", borderBottom: "1px solid #ddd", textAlign: "right", fontVariantNumeric: "tabular-nums", fontSize: 15 }}>
                          {line.quantity_ordered}
                        </td>
                        <td style={{ padding: "4px", borderBottom: "1px solid #ddd", textAlign: "right", fontVariantNumeric: "tabular-nums", fontSize: 15, fontWeight: 600 }}>
                          {packed}
                        </td>
                        <td style={{ padding: "4px", borderBottom: "1px solid #ddd", textAlign: "right", fontSize: 14 }}>
                          {line.unit || line.products?.unit || "kg"}
                        </td>
                        <td style={{ padding: "4px", borderBottom: "1px solid #ddd", textAlign: "right", fontSize: 14, fontVariantNumeric: "tabular-nums" }}>
                          {price.toFixed(2)}
                        </td>
                        <td style={{ padding: "4px", borderBottom: "1px solid #ddd", textAlign: "right", fontSize: 15, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                          {lineVal.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}</Fragment>)}
                    {/* Empty rows to fill A4 space */}
                    {Array.from({ length: Math.max(0, 20 - lines.length) }).map((_, i) => (
                      <tr key={`empty-${i}`} style={{ background: (lines.length + i) % 2 === 0 ? "#fff" : "#f7f7f7" }}>
                        {Array.from({ length: 8 }).map((_, ci) => (
                          <td key={ci} style={{ padding: "4px", borderBottom: "1px solid #ddd", height: 20 }}>&nbsp;</td>
                        ))}
                      </tr>
                    ))}
                </tbody>
              </table>
              </div>

              {/* Totals */}
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 12 }}>
                <table style={{ borderCollapse: "collapse", minWidth: 280 }}>
                  <tbody>
                    {([
                      ["Antal rader", String(lines.length)],
                      ["Total vikt (kg)", totalWeight > 0 ? totalWeight.toFixed(2) : "—"],
                      ["Totalt ordervärde (kr)", totalValue.toFixed(2)],
                      ["Antal kollin / Boxes", ""],
                      ["Antal pallar / Pallets", ""],
                    ] as [string, string][]).map(([label, value]) => (
                      <tr key={label}>
                        <td style={{ padding: "3px 10px 3px 0", fontWeight: 600, fontSize: 15, color: "#444" }}>{label}</td>
                        <td style={{ padding: "3px 0", borderBottom: "1px solid #ccc", fontSize: 16, minWidth: 80, textAlign: "right", fontWeight: label.includes("ordervärde") ? 700 : 400 }}>{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Signatures */}
              <div style={{ display: "flex", gap: 16, marginTop: 24 }}>
                {["Packad av / Packed By", "Chaufför / Driver", "Mottagen av / Received By"].map((label) => (
                  <div key={label} style={{ flex: 1, textAlign: "center" }}>
                    <div style={{ borderBottom: "1px solid #999", height: 36, marginBottom: 4 }}></div>
                    <div style={{ fontSize: 14, color: "#666", fontWeight: 600, textTransform: "uppercase" }}>{label}</div>
                  </div>
                ))}
              </div>


              {/* Footer */}
              <div style={{ marginTop: 20, borderTop: "1px solid #ccc", paddingTop: 8, fontSize: 14, color: "#999", display: "flex", justifyContent: "space-between" }}>
                <span>Utskriven: {new Date().toLocaleDateString("sv-SE")} {new Date().toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" })}</span>
                <span>Följesedel-ID: {order.id?.slice(0, 8)}</span>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="px-6 pb-5">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} className="text-xs">
            Stäng
          </Button>
          <Button size="sm" onClick={handlePrint} className="text-xs gap-1.5">
            <Printer className="h-3.5 w-3.5" /> Skriv ut
          </Button>
          <Button size="sm" className="text-xs gap-1.5" onClick={() => {
            void downloadOrderDocument(order, "delivery").catch(() => toast.error("PDF-filen kunde inte skapas. Försök igen."));
          }}>
            <Download className="h-3.5 w-3.5" /> Ladda ner PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
