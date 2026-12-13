/**
 * Attest av en tolkad följesedel: skapar inköpsrapport och rader.
 * Delas av Mejlinloppet (webbläsaren) och edge-funktionen inkop-morgonrutin;
 * Supabase-klienten skickas in så att koden inte beror på webbläsarklienten.
 */
import { buildSupplierIndex, lookupSupplier, matchProduct, isPackagingLine } from "./foljesedelMatch.ts";
import type { MatchProduct } from "./foljesedelMatch.ts";
import type { SizeGrade } from "./sizeGrades.ts";
import { safeDate } from "./parsedDates.ts";
import { cleanLotNumbers, sellerCodeFrom } from "./lotNumbers.ts";
import { kolliFieldsFromParsed } from "./purchaseLineKolli.ts";

export interface SupplierDocument {
  id: string;
  storage_path: string;
  file_name: string | null;
  file_hash: string | null;
  doc_type: string;
  supplier_id: string | null;
  legal_entity_id: string | null;
  document_number: string | null;
  document_date: string | null;
  delivery_date: string | null;
  total_ex_vat: number | null;
  parsed: { document?: Record<string, any>; lines?: any[] } | null;
  parse_status: string;
  parse_error: string | null;
  status: string;
  reject_reason: string | null;
  duplicate_of: string | null;
  purchase_report_id: string | null;
  approved_at: string | null;
  created_at: string;
  message_id: string | null;
}

export interface ApproveContext {
  products: MatchProduct[];
  suppliers: { id: string; name: string }[];
  sizeGrades: SizeGrade[];
  staffId?: string | null;
}

const today = () => new Date().toISOString().slice(0, 10);

/**
 * Skapar inköpsrapporten med rader från ett attesterat följesedelsutkast.
 * Returnerar rapportens id — partierna bokförs sedan med samma dialog som vid
 * manuell inläsning, så att bokföringen är en enda kodväg.
 */
export async function approveDeliveryNote(
  supabase: any,
  doc: SupplierDocument,
  ctx: ApproveContext,
  fileUrl: (path: string) => string,
): Promise<string> {
  if (doc.status === "dubblett") throw new Error("Dokumentet är redan registrerat.");
  if (doc.doc_type === "paminnelse") {
    throw new Error("Påminnelser och inkassokrav kan inte bokföras som inköp.");
  }
  if (doc.parse_status !== "tolkad") throw new Error("Dokumentet är inte tolkat.");

  if (doc.purchase_report_id) return doc.purchase_report_id;

  const header = doc.parsed?.document ?? {};
  const lines = doc.parsed?.lines ?? [];
  const supplierId =
    doc.supplier_id ??
    (header.supplier_name
      ? lookupSupplier(buildSupplierIndex(ctx.suppliers as any), String(header.supplier_name))?.id ?? null
      : null);

  // En resursavbruten tom rapport får återställas, aldrig en rapport med rader.
  const duplicates = new Map<string, { id: string; file_name: string | null; status: string; file_hash: string | null; document_number: string | null; supplier_id: string | null }>();
  const findDuplicates = async (query: any) => {
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await query.range(offset, offset + 999);
      if (error) throw error;
      for (const report of data ?? []) duplicates.set(report.id, report);
      if ((data?.length ?? 0) < 1000) break;
    }
  };
  if (doc.file_hash) {
    await findDuplicates(supabase.from("purchase_reports").select("id, file_name, status, file_hash, document_number, supplier_id")
      .eq("file_hash", doc.file_hash).order("id"));
  }
  if (supplierId && (doc.document_number || doc.document_date)) {
    let q = supabase.from("purchase_reports").select("id, file_name, status, file_hash, document_number, supplier_id").eq("supplier_id", supplierId);
    if (doc.document_number) q = q.eq("document_number", doc.document_number);
    else if (doc.document_date) q = q.eq("document_date", doc.document_date);
    await findDuplicates(q.order("id"));
  }
  for (const dup of duplicates.values()) {
    const sameDocument = (!!doc.file_hash && dup.file_hash === doc.file_hash) ||
      (!!doc.document_number && dup.document_number === doc.document_number && dup.supplier_id === supplierId);
    if (sameDocument && dup.status === "Bearbetar") {
      const { count, error } = await supabase.from("purchase_report_lines")
        .select("id", { count: "exact", head: true }).eq("report_id", dup.id);
      if (error) throw error;
      if (count === 0) {
        const { error: rejectedError } = await supabase.from("purchase_report_rejected_lines").delete().eq("report_id", dup.id);
        if (rejectedError) throw rejectedError;
        const { error: deleteError } = await supabase.from("purchase_reports").delete().eq("id", dup.id).eq("status", "Bearbetar");
        if (deleteError) throw deleteError;
        continue;
      }
    }
      await supabase
        .from("supplier_documents")
        .update({ status: "dubblett", reject_reason: `Redan registrerad som ${(dup as any).file_name ?? "inköpsrapport"}` })
        .eq("id", doc.id);
      throw new Error("Redan registrerad — inköpsrapport med samma dokumentnummer finns.");
  }

  const docDate = safeDate(doc.document_date) || safeDate(doc.delivery_date) || today();
  const { data: report, error: reportError } = await supabase
    .from("purchase_reports")
    .insert({
      file_name: doc.file_name ?? "Mejlinlopp",
      file_url: fileUrl(doc.storage_path),
      file_hash: doc.file_hash,
      status: "Bearbetar",
      report_date: docDate,
      supplier_id: supplierId,
      supplier_name_raw: (header.supplier_name as string) ?? null,
      document_number: doc.document_number,
      document_type: doc.doc_type,
      document_date: safeDate(doc.document_date),
      delivery_date: safeDate(doc.delivery_date),
      total_ex_vat: doc.total_ex_vat,
      legal_entity_id: doc.legal_entity_id,
      notes: (header.notes as string) ?? null,
    } as any)
    .select("id")
    .single();
  if (reportError || !report) throw reportError ?? new Error("Kunde inte skapa inköpsrapport");

  const [{ data: aliases }, { data: articleMap }] = await Promise.all([
    supabase.from("species_latin_aliases").select("alias, latin_name"),
    supabase.from("supplier_article_map").select("supplier_id, supplier_article_no, product_id"),
  ]);

  const accepted: any[] = [];
  const rejected: any[] = [];

  lines.forEach((p: any, index: number) => {
    if (isPackagingLine(p.product_name)) {
      rejected.push({ report_id: report.id, row_index: index + 1, reason: "Emballage, ingen vara", raw_data: p });
      return;
    }
    if (!p.product_name || !(Number(p.quantity) > 0)) {
      rejected.push({
        report_id: report.id,
        row_index: index + 1,
        reason: !p.product_name ? "Produktnamn saknas" : "Kvantitet saknas eller är noll",
        raw_data: p,
      });
      return;
    }

    const match = matchProduct(p, {
      products: ctx.products,
      aliases: (aliases ?? []) as any,
      articleMap: (articleMap ?? []) as any,
      supplierId,
      supplierName: ctx.suppliers.find(s => s.id === supplierId)?.name ?? null,
      grades: ctx.sizeGrades as any,
    });

    const qty = Number(p.quantity) || 0;
    const unitPrice = Number(p.unit_price ?? 0) || 0;
    // Radsumma saknas ibland i dokumentet — räkna då fram den.
    const lineTotal = Number(p.line_total ?? 0) || qty * unitPrice;
    const ordered = Number(p.ordered_quantity ?? 0) || null;

    accepted.push({
      report_id: report.id,
      product_name: p.product_name,
      product_id: match.needsConfirmation ? null : match.productId,
      match_method: match.method,
      supplier_article_no: p.supplier_article_no ?? null,
      size_grade: p.size_grade ?? null,
      quantity: qty,
      ordered_quantity: ordered,
      qty_variance_flag: !!ordered && Math.abs(qty - ordered) / ordered > 0.1,
      unit: p.unit ?? "kg",
      unit_price: unitPrice,
      line_total: lineTotal,
      amount_mismatch:
        lineTotal > 0 && unitPrice > 0 &&
        Math.abs(lineTotal - unitPrice * qty) > Math.max(1, lineTotal * 0.02),
      latin_name: p.latin_name ?? null,
      species_fao_code: p.species_fao_code ?? null,
      // Kvalitetsklass och säljarkod ("Kategori A ToCa") är inget partinummer —
      // säljarkoden sparas som båt/säljare i stället.
      lot_numbers: cleanLotNumbers(p.lot_numbers),
      ...kolliFieldsFromParsed(p),
      best_before: safeDate(p.best_before),
      catch_area: p.catch_area ?? null,
      catch_date_from: safeDate(p.catch_date_from),
      catch_date_to: safeDate(p.catch_date_to),
      fishing_gear: p.fishing_gear ?? null,
      fishing_gear_code: p.fishing_gear_code ?? null,
      vessel_name:
        p.vessel_name ??
        (Array.isArray(p.lot_numbers)
          ? p.lot_numbers.map((v: unknown) => sellerCodeFrom(String(v ?? ""))).find(Boolean) ?? null
          : null),
      vessel_reg: p.vessel_reg ?? null,
      vessel_nation: p.vessel_nation ?? null,
      presentation: p.presentation ?? null,
      condition: p.condition ?? null,
      grade: p.grade ?? null,
      certificate: p.certificate ?? null,
      supplier_name: (header.supplier_name as string) ?? null,
      status: "Inköpt",
      purchase_date: docDate,
    });
  });

  if (rejected.length) {
    const { error } = await supabase.from("purchase_report_rejected_lines").insert(rejected);
    if (error) throw error;
  }
  if (accepted.length) {
    const { error } = await supabase.from("purchase_report_lines").insert(accepted);
    if (error) {
      // Lämna aldrig rapporten kvar på "Bearbetar" när radinläsningen brutit.
      await supabase
        .from("purchase_reports")
        .update({ status: "Fel", notes: error.message } as any)
        .eq("id", report.id);
      throw error;
    }
  }

  const total = accepted.reduce((s, p) => s + (p.line_total ?? 0), 0);
  const { error: finishError } = await supabase
    .from("purchase_reports")
    .update({ status: accepted.length ? "Klar" : "Inga produkter hittades", total_amount: total })
    .eq("id", report.id);
  if (finishError) throw finishError;

  const { error: linkError } = await supabase
    .from("supplier_documents")
    .update({
      status: "attesterad",
      purchase_report_id: report.id,
      approved_at: new Date().toISOString(),
      supplier_id: supplierId,
    })
    .eq("id", doc.id);
  if (linkError) throw linkError;

  return report.id as string;
}
