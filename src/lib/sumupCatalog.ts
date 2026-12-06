import * as XLSX from "xlsx";
import type { Database } from "../integrations/supabase/types";
import type { CatalogDiff, CatalogDiffKind, CatalogDiffRow, CatalogProfile, CatalogRow, PosCatalogRow } from "../../supabase/functions/_shared/sumupCatalog";
import { skuKey } from "../../supabase/functions/_shared/sumupCatalog";
export * from "../../supabase/functions/_shared/sumupCatalog";
export function downloadCsv(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}
const num = (value: unknown): number | null => {
  if (value == null || String(value).trim() === "") return null;
  const text = String(value).replace(/[^\d,.-]/g, "");
  const norm = text.lastIndexOf(",") > text.lastIndexOf(".") ? text.replace(/\./g, "").replace(",", ".") : text.replace(/,/g, "");
  const n = Number(norm);
  return norm && Number.isFinite(n) ? n : null;
};
const pick = (row: Record<string, unknown>, keys: string[]) => {
  for (const key of keys) {
    const entry = Object.entries(row).find(([k]) => k.replace(/^\uFEFF/, "").trim().toLowerCase() === key);
    if (entry) return entry[1];
  }
  return undefined;
};
export function parseSumupCatalogBuffer(buffer: ArrayBuffer): PosCatalogRow[] {
  const bytes = new Uint8Array(buffer);
  const isExcel = (bytes[0] === 0x50 && bytes[1] === 0x4b) || (bytes[0] === 0xd0 && bytes[1] === 0xcf);
  const text = isExcel ? "" : new TextDecoder("utf-8").decode(buffer).replace(/^\uFEFF/, "");
  const workbook = isExcel ? XLSX.read(buffer, { type: "array", raw: true })
    : XLSX.read(text, { type: "string", raw: true, FS: text.split(/\r?\n/, 1)[0].includes(",") ? "," : ";" });
  const firstName = workbook.SheetNames[0];
  if (!firstName) return [];
  const sheet = workbook.Sheets[firstName];
  if (!sheet) return [];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "", raw: true });
  if (raw.length && pick(raw[0], ["item name", "name", "artikel", "produkt"]) === undefined) throw new Error("Filen saknar kolumnen Item name.");
  return raw.filter(row => Object.values(row).some(v => String(v).trim() !== "")).map(row => ({
    name: String(pick(row, ["item name", "name", "artikel", "produkt"]) ?? "").trim(),
    sku: String(pick(row, ["sku", "artikelnummer"]) ?? "").trim() || null,
    price: num(pick(row, ["price", "pris", "preis"])), vat_rate: num(pick(row, ["tax rate (%)", "tax rate", "moms", "mwst"])),
    unit: String(pick(row, ["unit"]) ?? "").trim() || null,
    barcode: String(pick(row, ["barcode"]) ?? "").trim() || null, category: String(pick(row, ["category"]) ?? "").trim() || null,
  }));
}
export async function parseSumupCatalogFile(file: File) { return parseSumupCatalogBuffer(await file.arrayBuffer()); }
export function diffCatalog(erp: CatalogRow[], pos: PosCatalogRow[], knownSkus = erp.map(e => e.sku ?? ""), outsidePosSkus: string[] = []): CatalogDiff {
  const outside = new Set(outsidePosSkus.map(skuKey));
  const erpBySku = new Map(erp.map(e => [skuKey(e.sku), e]));
  const known = new Set(knownSkus.map(skuKey));
  const seen = new Set<string>();
  const rows: CatalogDiffRow[] = [];
  for (const p of pos) {
    const key = skuKey(p.sku);
    const e = erpBySku.get(key);
    if (!key || !e) {
      const kind = !key ? "saknar_sku" : outside.has(key) ? "utanfor_kassasortiment" : known.has(key) ? "utanfor_export" : "saknas_i_erp";
      rows.push({ name: p.name, sku: p.sku, kind, issues: [kind], pos_price: p.price, pos_vat: p.vat_rate, pos_unit: p.unit });
      continue;
    }
    seen.add(key);
    const issues: CatalogDiffKind[] = [];
    if (p.price == null || Math.abs(e.price - p.price) > 0.010000001) issues.push("pris");
    if (p.vat_rate == null || Math.abs(e.vat_rate - p.vat_rate) > 0.000001) issues.push("moms");
    if ((e.unit === "kg") !== (p.unit?.trim().toLowerCase() === "weight.kilogram")) issues.push("enhet");
    rows.push({ name: e.name, sku: e.sku, kind: issues[0] ?? "ok", issues, erp_price: e.price, pos_price: p.price,
      erp_vat: e.vat_rate, pos_vat: p.vat_rate, erp_unit: e.unit, pos_unit: p.unit,
      diff: p.price == null ? null : Number((e.price - p.price).toFixed(2)) });
  }
  for (const e of erp) if (!seen.has(skuKey(e.sku))) rows.push({ name: e.name, sku: e.sku, kind: "saknas_i_kassan", issues: ["saknas_i_kassan"], erp_price: e.price });
  const count = (kind: CatalogDiffKind) => rows.filter(r => r.issues.includes(kind)).length;
  return { rows, matched: rows.filter(r => r.kind === "ok").length, priceDiff: count("pris"), vatDiff: count("moms"), unitDiff: count("enhet"),
    missingInPos: count("saknas_i_kassan"), missingInErp: count("saknas_i_erp"), missingSku: count("saknar_sku"), outsidePos: count("utanfor_kassasortiment") };
}
export function catalogAuditValues(profile: CatalogProfile, filename: string, diff: CatalogDiff, userId: string) {
  return { merchant_code: profile.merchant_code, store_id: profile.store_id, legal_entity_id: profile.legal_entity_id, currency: profile.currency,
    source_filename: filename, row_count: diff.rows.length, matched_count: diff.matched, price_diff_count: diff.priceDiff,
    vat_diff_count: diff.vatDiff, unit_diff_count: diff.unitDiff, missing_sku_count: diff.missingSku,
    missing_in_pos_count: diff.missingInPos, missing_in_erp_count: diff.missingInErp, outside_pos_count: diff.outsidePos ?? 0,
    details: JSON.parse(JSON.stringify(diff.rows.filter(r => r.kind !== "ok"))) as Database["public"]["Tables"]["sumup_catalog_audits"]["Insert"]["details"], created_by: userId };
}
