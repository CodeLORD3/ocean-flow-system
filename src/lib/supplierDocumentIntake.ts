/**
 * Attest av leverantörsdokument som hämtats från mejl.
 *
 * Ingenting bokförs automatiskt: dokumentet ligger som utkast tills personal
 * attesterar. Själva följesedelsattesten ligger i den delade modulen
 * deliveryNote.ts så att morgonrutinen gör exakt samma sak.
 */
import { supabase } from "@/integrations/supabase/client";
import {
  approveDeliveryNote as approveDeliveryNoteWith,
  type ApproveContext,
  type SupplierDocument,
} from "../../supabase/functions/_shared/purchasing/deliveryNote";

export type { ApproveContext, SupplierDocument };

/** Publik-URL-formen som resten av inköpsrapporteringen använder för filvisning. */
export function documentFileUrl(path: string): string {
  const { data } = supabase.storage.from("leverantorsdokument").getPublicUrl(path);
  return data.publicUrl;
}

/** Skapar inköpsrapporten med rader från ett attesterat följesedelsutkast. */
export function approveDeliveryNote(doc: SupplierDocument, ctx: ApproveContext): Promise<string> {
  return approveDeliveryNoteWith(supabase, doc, ctx, documentFileUrl);
}

export interface InvoiceMatchRow {
  lotId: string;
  lotNumber: string;
  productName: string;
  previousCost: number | null;
  invoiceCost: number;
  diff: number | null;
}

/**
 * Trevägsmatchning: fakturans rader mot följesedelns partier via
 * dokumentnummer/leverantör. Visar prisdiff per rad utan att ändra något.
 */
export async function matchInvoiceToLots(doc: SupplierDocument): Promise<InvoiceMatchRow[]> {
  const lines = doc.parsed?.lines ?? [];
  if (!doc.supplier_id || lines.length === 0) return [];

  const { data: lots } = await supabase
    .from("lots")
    .select("id, lot_number, unit_cost, product_id, products(name), supplier_id")
    .eq("supplier_id", doc.supplier_id)
    .eq("price_status", "preliminar");

  const rows: InvoiceMatchRow[] = [];
  (lines as any[]).forEach((line) => {
    const numbers: string[] = Array.isArray(line.lot_numbers) ? line.lot_numbers : [];
    const invoiceCost = Number(line.unit_price ?? 0) || 0;
    if (!invoiceCost) return;
    (lots ?? []).forEach((lot: any) => {
      const hit = numbers.some((n) => String(lot.lot_number).includes(String(n))) ||
        (line.product_name && lot.products?.name &&
          String(lot.products.name).toLowerCase() === String(line.product_name).toLowerCase());
      if (!hit) return;
      const prev = lot.unit_cost === null ? null : Number(lot.unit_cost);
      rows.push({
        lotId: lot.id,
        lotNumber: lot.lot_number,
        productName: lot.products?.name ?? line.product_name,
        previousCost: prev,
        invoiceCost,
        diff: prev === null ? null : invoiceCost - prev,
      });
    });
  });
  return rows;
}

/** Attest av faktura: fastställer partipriset via samma RPC som manuellt flöde. */
export async function approveInvoice(doc: SupplierDocument, rows: InvoiceMatchRow[]): Promise<number> {
  if (doc.doc_type === "paminnelse") {
    throw new Error("Påminnelser och inkassokrav får inte påverka partipriser.");
  }
  let updated = 0;
  for (const row of rows) {


    const { error } = await supabase.rpc("finalize_lot_price", {
      _lot_id: row.lotId,
      _final_unit_cost: row.invoiceCost,
      _invoice_number: doc.document_number,
      _invoice_date: doc.document_date,
    } as any);
    if (error) throw error;
    updated++;
  }
  await supabase
    .from("supplier_documents")
    .update({ status: "attesterad", approved_at: new Date().toISOString() })
    .eq("id", doc.id);
  return updated;
}

/** Move only queue status and its reason; verify that existing access allowed the write. */
export async function setSupplierDocumentQueueStatus(
  id: string,
  status: "behover_atgard" | "utkast" | "avvisad",
  reason: string | null,
): Promise<void> {
  const { data, error } = await supabase
    .from("supplier_documents")
    .update({ status, reject_reason: reason })
    .eq("id", id)
    .select("id")
    .single();
  if (error) throw error;
  if (!data) throw new Error("Dokumentets status kunde inte sparas.");
}

export async function rejectDocument(id: string, reason: string): Promise<void> {
  await setSupplierDocumentQueueStatus(id, "avvisad", reason);
}
