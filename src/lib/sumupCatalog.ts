import * as XLSX from "xlsx";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../integrations/supabase/types";
import { resolveVatRate } from "./vatRates";

export type CatalogRow = {
  product_id?: string | null;
  name: string;
  sku?: string | null;
  category?: string | null;
  unit?: string | null;
  barcode?: string | null;
  image_url?: string | null;
  day_price?: number | null;
  retail_suggested?: number | null;
  price: number;
  vat_rate: number;
};
export type CatalogProfile = {
  merchant_code: string;
  store_id: string;
  store_name: string;
  store_code: string;
  legal_entity_id: string;
  legal_name: string;
  country: string;
  currency: string;
  timezone: string;
};
export type CatalogExclusion = CatalogRow & { reason: "saknar_sku" | "saknar_pris" | "inaktiv" };
export type CatalogData = {
  rows: CatalogRow[];
  excluded: CatalogExclusion[];
  knownSkus: string[];
  listName: string | null;
  publishedAt: string | null;
  date: string;
};
export type PosCatalogRow = {
  name: string;
  sku?: string | null;
  price: number | null;
  vat_rate?: number | null;
  unit?: string | null;
  barcode?: string | null;
  category?: string | null;
};
export type CatalogDiffKind = "ok" | "pris" | "moms" | "enhet" | "saknas_i_kassan" | "saknas_i_erp" | "saknar_sku" | "utanfor_export";
export type CatalogDiffRow = {
  name: string;
  kind: CatalogDiffKind;
  issues: CatalogDiffKind[];
  erp_price?: number | null;
  pos_price?: number | null;
  erp_vat?: number | null;
  pos_vat?: number | null;
  erp_unit?: string | null;
  pos_unit?: string | null;
  diff?: number | null;
  sku?: string | null;
};
export type CatalogDiff = {
  rows: CatalogDiffRow[];
  matched: number;
  priceDiff: number;
  vatDiff: number;
  unitDiff: number;
  missingInPos: number;
  missingInErp: number;
  missingSku: number;
};
export const skuKey = (sku: string | null | undefined) => (sku ?? "").trim().toLowerCase();
export const catalogDate = (profile: Pick<CatalogProfile, "timezone">, now = new Date()) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: profile.timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

// Stable pagination prevents the API's row cap from truncating the catalogue.
export async function readCatalogPages<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await page(offset, offset + 499);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < 500) return rows;
  }
}

export async function fetchSumupCatalogProfiles(client: SupabaseClient<Database>): Promise<CatalogProfile[]> {
  const [merchants, stores, entities] = await Promise.all([
    readCatalogPages((a, b) => client.from("sumup_merchants").select("merchant_code,store_id,timezone").order("merchant_code").range(a, b)),
    readCatalogPages((a, b) => client.from("stores").select("id,name,store_code,slug,country,currency,legal_entity_id").order("id").range(a, b)),
    readCatalogPages((a, b) => client.from("legal_entities").select("legal_entity_id,legal_name").order("legal_entity_id").range(a, b)),
  ]);
  return merchants.flatMap(m => {
    const store = stores.find(s => s.id === m.store_id);
    if (!store) return [];
    return [{ merchant_code: m.merchant_code, store_id: store.id, store_name: store.name,
      store_code: store.store_code || store.slug, legal_entity_id: store.legal_entity_id,
      legal_name: entities.find(e => e.legal_entity_id === store.legal_entity_id)?.legal_name ?? store.legal_entity_id,
      country: store.country, currency: store.currency, timezone: m.timezone }];
  }).sort((a, b) => (a.country === "SE" ? 0 : 1) - (b.country === "SE" ? 0 : 1) || a.store_name.localeCompare(b.store_name, "sv") || a.merchant_code.localeCompare(b.merchant_code));
}

export function selectCatalogRows(
  items: { product_id: string; price_inc_vat: number; valid_from: string; published_at?: string | null }[],
  products: (Omit<CatalogRow, "price" | "vat_rate"> & { id: string; active: boolean | null })[],
  overrides: { product_id: string; price_inc_vat: number; valid_from: string; valid_to: string | null }[],
  vatRows: Parameters<typeof resolveVatRate>[0],
  profile: CatalogProfile,
  date: string,
) {
  const productById = new Map(products.map(p => [p.id, p]));
  const rows: CatalogRow[] = [];
  const excluded: CatalogExclusion[] = [];
  const validityDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : catalogDate(profile, new Date(value));
  const latestByProduct = new Map<string, (typeof items)[number]>();
  const timestamp = (value: string) => new Date(value).getTime();
  for (const item of items) {
    if (validityDate(item.valid_from) > date) continue;
    const previous = latestByProduct.get(item.product_id);
    if (!previous || timestamp(item.valid_from) > timestamp(previous.valid_from)
      || (timestamp(item.valid_from) === timestamp(previous.valid_from)
        && timestamp(item.published_at ?? "1970-01-01") > timestamp(previous.published_at ?? "1970-01-01"))) {
      latestByProduct.set(item.product_id, item);
    }
  }
  for (const item of latestByProduct.values()) {
    const p = productById.get(item.product_id);
    if (!p) throw new Error(`Produkten ${item.product_id} kan inte läsas. Katalogen är ofullständig.`);
    const override = overrides.filter(o => o.product_id === p.id && validityDate(o.valid_from) <= date && (o.valid_to == null || validityDate(o.valid_to) >= date))
      .sort((a, b) => b.valid_from.localeCompare(a.valid_from))[0];
    const vat = vatRows.filter(v => (!v.valid_from || v.valid_from <= date) && (!v.valid_to || v.valid_to >= date));
    const row: CatalogRow = { ...p, product_id: p.id, price: Number(override?.price_inc_vat ?? item.price_inc_vat),
      vat_rate: resolveVatRate(vat, profile.legal_entity_id, p.category, profile.currency) };
    // Exclusive counts: inactive first, then missing SKU, then placeholder price.
    const reason = p.active !== true ? "inaktiv" : !skuKey(p.sku) ? "saknar_sku" : !Number.isFinite(row.price) || row.price <= 1 ? "saknar_pris" : null;
    if (reason) excluded.push({ ...row, reason }); else rows.push(row);
  }
  const order = (a: CatalogRow, b: CatalogRow) => (a.category ?? "").localeCompare(b.category ?? "", "sv") || a.name.localeCompare(b.name, "sv") || skuKey(a.sku).localeCompare(skuKey(b.sku));
  rows.sort(order);
  excluded.sort(order);
  return { rows, excluded, knownSkus: products.map(p => p.sku ?? "").filter(Boolean) };
}

export async function fetchSumupCatalog(client: SupabaseClient<Database>, profile: CatalogProfile, now = new Date()): Promise<CatalogData> {
  const date = catalogDate(profile, now);
  const { data: lists, error } = await client.from("pos_price_lists").select("id,name").eq("country_code", profile.country).eq("is_active", true)
    .order("created_at", { ascending: false }).order("id").limit(1);
  if (error) throw error;
  const list = lists?.[0];
  if (!list) return { rows: [], excluded: [], knownSkus: [], listName: null, publishedAt: null, date };
  const [items, products, overrides, vats] = await Promise.all([
    readCatalogPages((a, b) => client.from("pos_price_list_items").select("product_id,price_inc_vat,valid_from,published_at").eq("price_list_id", list.id).order("product_id").order("valid_from").order("published_at").order("id").range(a, b)),
    readCatalogPages((a, b) => client.from("products").select("id,name,sku,category,unit,barcode,image_url,active,day_price,retail_suggested").order("id").range(a, b)),
    readCatalogPages((a, b) => client.from("pos_store_price_overrides").select("product_id,price_inc_vat,valid_from,valid_to").eq("store_id", profile.store_id).order("valid_from", { ascending: false }).order("id").range(a, b)),
    readCatalogPages((a, b) => client.from("vat_rates").select("legal_entity_id,category,rate,valid_from,valid_to").order("valid_from", { ascending: false }).order("id").range(a, b)),
  ]);
  return { ...selectCatalogRows(items, products, overrides, vats, profile, date), listName: list.name,
    publishedAt: items.map(i => i.published_at).sort().at(-1) ?? null, date };
}

export const SUMUP_IMPORT_HEADER = [
  "Item name", "Variations", "Option set 1", "Option 1", "Option set 2", "Option 2", "Option set 3", "Option 3", "Option set 4", "Option 4",
  "Is variation visible", "Price", "On sale in Online Store?", "Regular price", "Tax rate (%)", "Set up different prices and VAT for takeaway",
  "Take away price", "Takeaway tax rate", "Unit", "Track inventory?", "Quantity", "Low stock threshold", "SKU", "Barcode", "Modifiers", "Description",
  "Category", "Display colour in POS checkout", "Image 1", "Image 2", "Image 3", "Image 4", "Image 5", "Image 6", "Image 7",
  "Display item in Online Store?", "SEO title", "SEO Description", "Shipping weight [kg]",
] as const;
const csvCell = (value: unknown) => {
  const text = value == null ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
export function validateSumupExport(rows: CatalogRow[]): string | null {
  const seen = new Set<string>();
  for (const row of rows) {
    const key = skuKey(row.sku);
    if (!key) return `Artikeln ${row.name} saknar SKU. Exporten stoppades.`;
    if (seen.has(key)) return `Dubblerad SKU: ${row.sku?.trim()}. Exporten stoppades.`;
    seen.add(key);
  }
  return null;
}
export function buildSumupImportCsv(rows: CatalogRow[], _profile: Pick<CatalogProfile, "currency">): string {
  const error = validateSumupExport(rows);
  if (error) throw new Error(error);
  const lines = rows.map(row => {
    const fields: Record<string, string> = {
      "Item name": row.name, Price: row.price.toFixed(2), "On sale in Online Store?": "No", "Tax rate (%)": String(row.vat_rate),
      Unit: row.unit === "kg" ? "weight.kilogram" : "", "Track inventory?": "No", SKU: row.sku?.trim() ?? "",
      Barcode: /^\d{8}$|^\d{13}$/.test(row.barcode ?? "") ? row.barcode ?? "" : "",
      Category: row.category ?? "", "Image 1": row.image_url?.startsWith("https://") ? row.image_url : "", "Display item in Online Store?": "No",
    };
    return SUMUP_IMPORT_HEADER.map(header => csvCell(fields[header] ?? "")).join(",");
  });
  return `\uFEFF${[SUMUP_IMPORT_HEADER.join(","), ...lines].join("\r\n")}\r\n`;
}
export const sumupCatalogFilename = (profile: CatalogProfile, date: string) => `sumup-katalog-${profile.store_code}-${date}.csv`;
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
export function diffCatalog(erp: CatalogRow[], pos: PosCatalogRow[], knownSkus = erp.map(e => e.sku ?? "")): CatalogDiff {
  const erpBySku = new Map(erp.map(e => [skuKey(e.sku), e]));
  const known = new Set(knownSkus.map(skuKey));
  const seen = new Set<string>();
  const rows: CatalogDiffRow[] = [];
  for (const p of pos) {
    const key = skuKey(p.sku);
    const e = erpBySku.get(key);
    if (!key || !e) {
      const kind = !key ? "saknar_sku" : known.has(key) ? "utanfor_export" : "saknas_i_erp";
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
    missingInPos: count("saknas_i_kassan"), missingInErp: count("saknas_i_erp"), missingSku: count("saknar_sku") };
}
export function catalogAuditValues(profile: CatalogProfile, filename: string, diff: CatalogDiff, userId: string) {
  return { merchant_code: profile.merchant_code, store_id: profile.store_id, legal_entity_id: profile.legal_entity_id, currency: profile.currency,
    source_filename: filename, row_count: diff.rows.length, matched_count: diff.matched, price_diff_count: diff.priceDiff,
    vat_diff_count: diff.vatDiff, unit_diff_count: diff.unitDiff, missing_sku_count: diff.missingSku,
    missing_in_pos_count: diff.missingInPos, missing_in_erp_count: diff.missingInErp,
    details: JSON.parse(JSON.stringify(diff.rows.filter(r => r.kind !== "ok"))) as Database["public"]["Tables"]["sumup_catalog_audits"]["Insert"]["details"], created_by: userId };
}
