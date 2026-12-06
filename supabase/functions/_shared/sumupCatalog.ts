// Shared by the Katalog SumUp panel and the sumup-catalog-robot edge function, so both build the exact same file.
import { resolveVatRate } from "./pricing/vatRates.ts";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CatalogClient = { from: (table: string) => any };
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
export type CatalogExclusion = CatalogRow & { reason: "saknar_sku" | "saknar_pris" | "inaktiv" | "kategori_ej_kassa" };
export type CatalogData = {
  rows: CatalogRow[];
  excluded: CatalogExclusion[];
  knownSkus: string[];
  /** S1g: SKUs of products whose category is not in the POS assortment. */
  outsidePosSkus: string[];
  categories: CatalogCategory[];
  listName: string | null;
  publishedAt: string | null;
  date: string;
};
export type CatalogCategory = { category: string; in_pos: boolean; note?: string | null; updated_at?: string | null; updated_by?: string | null };
/** S1g: categories in the POS assortment; a category missing from the table counts as not in the POS. */
export const posCategorySet = (categories: Pick<CatalogCategory, "category" | "in_pos">[]) => new Set(categories.filter(c => c.in_pos).map(c => c.category));
export type PosCatalogRow = {
  name: string;
  sku?: string | null;
  price: number | null;
  vat_rate?: number | null;
  unit?: string | null;
  barcode?: string | null;
  category?: string | null;
};
export type CatalogDiffKind = "ok" | "pris" | "moms" | "enhet" | "saknas_i_kassan" | "saknas_i_erp" | "saknar_sku" | "utanfor_export" | "utanfor_kassasortiment";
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
  outsidePos: number;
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

export async function fetchSumupCatalogProfiles(client: CatalogClient): Promise<CatalogProfile[]> {
  const [merchants, stores, entities] = await Promise.all([
    readCatalogPages<{ merchant_code: string; store_id: string; timezone: string }>((a, b) => client.from("sumup_merchants").select("merchant_code,store_id,timezone").order("merchant_code").range(a, b)),
    readCatalogPages<{ id: string; name: string; store_code: string | null; slug: string; country: string; currency: string; legal_entity_id: string }>((a, b) => client.from("stores").select("id,name,store_code,slug,country,currency,legal_entity_id").order("id").range(a, b)),
    readCatalogPages<{ legal_entity_id: string; legal_name: string }>((a, b) => client.from("legal_entities").select("legal_entity_id,legal_name").order("legal_entity_id").range(a, b)),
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
  posCategories: Set<string> | null = null,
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
    // Exclusive counts: inactive, category not in POS (S1g), missing SKU, placeholder price.
    const reason = p.active !== true ? "inaktiv" : posCategories && !posCategories.has(p.category ?? "") ? "kategori_ej_kassa" : !skuKey(p.sku) ? "saknar_sku" : !Number.isFinite(row.price) || row.price <= 1 ? "saknar_pris" : null;
    if (reason) excluded.push({ ...row, reason }); else rows.push(row);
  }
  const order = (a: CatalogRow, b: CatalogRow) => (a.category ?? "").localeCompare(b.category ?? "", "sv") || a.name.localeCompare(b.name, "sv") || skuKey(a.sku).localeCompare(skuKey(b.sku));
  rows.sort(order);
  excluded.sort(order);
  return { rows, excluded, knownSkus: products.map(p => p.sku ?? "").filter(Boolean),
    outsidePosSkus: posCategories ? products.filter(p => p.sku && !posCategories.has(p.category ?? "")).map(p => p.sku!) : [] };
}

export async function fetchSumupCatalog(client: CatalogClient, profile: CatalogProfile, now = new Date()): Promise<CatalogData> {
  const date = catalogDate(profile, now);
  const { data: lists, error } = await client.from("pos_price_lists").select("id,name").eq("country_code", profile.country).eq("is_active", true)
    .order("created_at", { ascending: false }).order("id").limit(1);
  if (error) throw error;
  const list = lists?.[0];
  if (!list) return { rows: [], excluded: [], knownSkus: [], outsidePosSkus: [], categories: [], listName: null, publishedAt: null, date };
  const [items, products, overrides, vats, categories] = await Promise.all([
    readCatalogPages<{ product_id: string; price_inc_vat: number; valid_from: string; published_at: string | null }>((a, b) => client.from("pos_price_list_items").select("product_id,price_inc_vat,valid_from,published_at").eq("price_list_id", list.id).order("product_id").order("valid_from").order("published_at").range(a, b)),
    readCatalogPages<Omit<CatalogRow, "price" | "vat_rate"> & { id: string; active: boolean | null }>((a, b) => client.from("products").select("id,name,sku,category,unit,barcode,image_url,active,day_price,retail_suggested").order("id").range(a, b)),
    readCatalogPages<{ product_id: string; price_inc_vat: number; valid_from: string; valid_to: string | null }>((a, b) => client.from("pos_store_price_overrides").select("product_id,price_inc_vat,valid_from,valid_to").eq("store_id", profile.store_id).order("valid_from", { ascending: false }).order("id").range(a, b)),
    readCatalogPages<Parameters<typeof resolveVatRate>[0][number]>((a, b) => client.from("vat_rates").select("legal_entity_id,category,rate,valid_from,valid_to").order("valid_from", { ascending: false }).order("id").range(a, b)),
    readCatalogPages<CatalogCategory>((a, b) => client.from("sumup_catalog_categories").select("category,in_pos,note,updated_at,updated_by").order("category").range(a, b)),
  ]);
  return { ...selectCatalogRows(items, products, overrides, vats, profile, date, posCategorySet(categories)), categories, listName: list.name,
    publishedAt: items.map(i => i.published_at).sort().at(-1) ?? null, date };
}

// Exactly SumUp's own export header (S1e): identical header makes SumUp skip column mapping.
export const SUMUP_IMPORT_HEADER = [
  "Item name", "Variations", "Option set 1", "Option 1", "Option set 2", "Option 2", "Option set 3", "Option 3", "Option set 4", "Option 4",
  "Is variation visible? (Yes/No)", "Price", "Cost price", "Variable price? (Yes/No)", "Tax rate (%)", "On sale in Online Store?",
  "Regular price (before sale)", "Set up different prices and VAT for takeaway", "Takeaway price", "Takeaway tax rate", "Unit",
  "Track inventory? (Yes/No)", "Quantity", "Low stock threshold", "SKU", "Barcode", "Modifiers", "Description (Online Store and Invoices only)",
  "Category", "Display item at Checkout? (Yes/No)", "Display colour in POS checkout", "Image 1", "Image 2", "Image 3", "Image 4", "Image 5",
  "Image 6", "Image 7", "Display item in Online Store? (Yes/No)", "SEO title (Online Store only)", "SEO description (Online Store only)",
  "Shipping weight [kg] (Online Store only)", "Display service in Bookings? (Yes/No)", "Duration [minutes] (Bookings only)",
  "Location [business/customer] (Bookings only)", "Item id (Do not change)", "Variant id (Do not change)",
] as const;
export const SNAPSHOT_REQUIRED_COLUMNS = ["Item name", "SKU", "Barcode", "Price", "Tax rate (%)", "Unit", "Item id (Do not change)", "Variant id (Do not change)"] as const;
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
/** RFC 4180 CSV: BOM, CRLF/LF, quoted fields with commas, quotes and line breaks. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const out: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && src[i + 1] === "\n") i++; row.push(cell); out.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); out.push(row); }
  return out.filter(r => r.some(v => v.trim() !== ""));
}
export const skuNorm = (sku: string | null | undefined) => { const v = (sku ?? "").trim().toUpperCase(); return v || null; };
export type SnapshotRow = { item_id: string; variant_id: string; sku_norm: string | null; sku_raw: string | null; item_name: string | null; barcode: string | null;
  price: string | null; tax_rate: string | null; unit: string | null; category: string | null; raw: Record<string, string> };
export type SnapshotParse = { ok: true; rows: SnapshotRow[]; error?: undefined; missing?: undefined } | { ok: false; rows?: undefined; error: string; missing: string[] };
export function parseSumupSnapshotCsv(text: string): SnapshotParse {
  const table = parseCsv(text);
  const header = (table[0] ?? []).map(h => h.trim());
  const missing = SNAPSHOT_REQUIRED_COLUMNS.filter(c => !header.includes(c));
  if (missing.length) return { ok: false, error: `Rubrikraden saknar kolumner: ${missing.join(", ")}`, missing };
  const rows: SnapshotRow[] = [];
  for (const [n, cells] of table.slice(1).entries()) {
    const raw: Record<string, string> = {};
    header.forEach((h, i) => { raw[h] = cells[i] ?? ""; });
    const variant = raw["Variant id (Do not change)"].trim(), item = raw["Item id (Do not change)"].trim();
    if (!variant || !item) return { ok: false, error: `Rad ${n + 2} saknar Item id eller Variant id`, missing: [] };
    const t = (k: string) => (raw[k] ?? "").trim() || null;
    rows.push({ item_id: item, variant_id: variant, sku_norm: skuNorm(raw.SKU), sku_raw: t("SKU"), item_name: t("Item name"), barcode: t("Barcode"),
      price: t("Price"), tax_rate: t("Tax rate (%)"), unit: t("Unit"), category: t("Category"), raw });
  }
  const variants = new Set<string>();
  for (const r of rows) { if (variants.has(r.variant_id)) return { ok: false, error: `Variant id ${r.variant_id} förekommer två gånger`, missing: [] }; variants.add(r.variant_id); }
  return { ok: true, rows };
}
export function analyzeSnapshot(rows: Pick<SnapshotRow, "variant_id" | "sku_norm" | "barcode">[], activeSkus: Iterable<string>) {
  const bySku = new Map<string, string[]>(), byBarcode = new Map<string, string[]>();
  for (const r of rows) {
    if (r.sku_norm) bySku.set(r.sku_norm, [...(bySku.get(r.sku_norm) ?? []), r.variant_id]);
    if (r.barcode) byBarcode.set(r.barcode, [...(byBarcode.get(r.barcode) ?? []), r.variant_id]);
  }
  const known = new Set([...activeSkus].map(s => skuNorm(s)).filter(Boolean) as string[]);
  const unknown = [...bySku.keys()].filter(s => !known.has(s));
  return { rows: rows.length, with_sku: rows.filter(r => r.sku_norm).length, without_sku: rows.filter(r => !r.sku_norm).length,
    duplicate_skus: [...bySku].filter(([, v]) => v.length > 1).map(([sku, variant_ids]) => ({ sku, variant_ids })),
    duplicate_barcodes: [...byBarcode].filter(([, v]) => v.length > 1).map(([barcode, variant_ids]) => ({ barcode, variant_ids })),
    unknown_skus: unknown, unknown_skus_count: unknown.length };
}
export type MergeStats = { updates: number; creates: number; excluded_duplicates: { sku: string; variant_ids: string[] }[];
  barcode_collisions: { sku: string; barcode: string; variant_id: string | null }[]; images_skipped_webp: number; images_skipped_other: number; hidden: number };
/** SumUp only accepts https image links whose path ends in .jpg/.jpeg/.png (verified import 6 Dec 2026: all .webp rejected). */
export function sumupImageStatus(url: string | null | undefined): "ok" | "none" | "webp" | "other" {
  const u = (url ?? "").trim();
  if (!u) return "none";
  const path = u.split(/[?#]/)[0].toLowerCase();
  if (path.endsWith(".webp")) return "webp";
  return u.toLowerCase().startsWith("https://") && /\.(jpe?g|png)$/.test(path) ? "ok" : "other";
}
const validBarcode = (b: string | null | undefined) => /^\d{8}$|^\d{13}$/.test(b ?? "") ? b ?? "" : "";
/** Builds SumUp import records; with a snapshot, matched SKUs update the existing SumUp variant instead of creating duplicates. */
export function mergeSumupCatalog(rows: CatalogRow[], snapshot: Pick<SnapshotRow, "item_id" | "variant_id" | "sku_norm" | "barcode" | "raw">[] = [], knownSkus: Iterable<string> = []) {
  const error = validateSumupExport(rows);
  if (error) throw new Error(error);
  const bySku = new Map<string, typeof snapshot>();
  const barcodeOwners = new Map<string, typeof snapshot>();
  for (const s of snapshot) {
    if (s.sku_norm) bySku.set(s.sku_norm, [...(bySku.get(s.sku_norm) ?? []), s]);
    if (s.barcode) barcodeOwners.set(s.barcode.trim(), [...(barcodeOwners.get(s.barcode.trim()) ?? []), s]);
  }
  const stats: MergeStats = { updates: 0, creates: 0, excluded_duplicates: [], barcode_collisions: [], images_skipped_webp: 0, images_skipped_other: 0, hidden: 0 };
  const usedBarcodes = new Set<string>();
  const records: Record<string, string>[] = [];
  for (const row of rows) {
    const sku = skuNorm(row.sku)!;
    const hits = bySku.get(sku) ?? [];
    if (hits.length > 1) { stats.excluded_duplicates.push({ sku: row.sku!.trim(), variant_ids: hits.map(h => h.variant_id) }); continue; }
    const hit = hits[0];
    let barcode = validBarcode(row.barcode);
    if (barcode) {
      const foreign = (barcodeOwners.get(barcode) ?? []).find(o => o.sku_norm !== sku);
      if (foreign) { stats.barcode_collisions.push({ sku: row.sku!.trim(), barcode, variant_id: foreign.variant_id }); barcode = ""; }
      else if (usedBarcodes.has(barcode)) { stats.barcode_collisions.push({ sku: row.sku!.trim(), barcode, variant_id: null }); barcode = ""; }
      else usedBarcodes.add(barcode);
    }
    const base: Record<string, string> = hit ? Object.fromEntries(SUMUP_IMPORT_HEADER.map(h => [h, hit.raw[h] ?? ""])) : {};
    const imgStatus = sumupImageStatus(row.image_url);
    const image = imgStatus === "ok" ? row.image_url!.trim() : "";
    if (imgStatus === "webp") stats.images_skipped_webp++; else if (imgStatus === "other") stats.images_skipped_other++;
    Object.assign(base, {
      "Item name": row.name, Price: row.price.toFixed(2), "Tax rate (%)": String(row.vat_rate), Unit: row.unit === "kg" ? "weight.kilogram" : "",
      SKU: row.sku?.trim() ?? "", Barcode: barcode, Category: row.category ?? "", "Variable price? (Yes/No)": "No", "Track inventory? (Yes/No)": "No",
      "Display item at Checkout? (Yes/No)": "Yes", "Image 1": image || (hit ? base["Image 1"] ?? "" : ""),
      "Item id (Do not change)": hit?.item_id ?? "", "Variant id (Do not change)": hit?.variant_id ?? "",
    });
    if (!hit) Object.assign(base, { "On sale in Online Store?": "No", "Display item in Online Store? (Yes/No)": "No", "Cost price": "" });
    if (hit) stats.updates++; else stats.creates++;
    records.push(base);
  }
  // S1g: SumUp import cannot delete, so known Makrilltrade SKUs outside today's export are hidden at checkout. Unknown/no-SKU rows are left alone.
  const exported = new Set(rows.map(r => skuNorm(r.sku)));
  const known = new Set([...knownSkus].map(skuNorm).filter(Boolean) as string[]);
  for (const s of snapshot) {
    if (!s.sku_norm || !known.has(s.sku_norm) || exported.has(s.sku_norm)) continue;
    records.push({ ...Object.fromEntries(SUMUP_IMPORT_HEADER.map(h => [h, s.raw[h] ?? ""])), "Display item at Checkout? (Yes/No)": "No",
      "Item id (Do not change)": s.item_id, "Variant id (Do not change)": s.variant_id });
    stats.hidden++;
  }
  return { records, stats };
}
export function sumupRecordsToCsv(records: Record<string, string>[]): string {
  const lines = records.map(r => SUMUP_IMPORT_HEADER.map(h => csvCell(r[h] ?? "")).join(","));
  return `\uFEFF${[SUMUP_IMPORT_HEADER.join(","), ...lines].join("\r\n")}\r\n`;
}
export function buildSumupImportCsv(rows: CatalogRow[], _profile: Pick<CatalogProfile, "currency">, snapshot: Parameters<typeof mergeSumupCatalog>[1] = []): string {
  return sumupRecordsToCsv(mergeSumupCatalog(rows, snapshot).records);
}
export async function fetchSumupSnapshot(client: CatalogClient, merchantCode: string) {
  const rows = await readCatalogPages<SnapshotRow & { seen_at: string }>((a, b) => client.from("sumup_catalog_snapshot_rows")
    .select("item_id,variant_id,sku_norm,sku_raw,item_name,barcode,price,tax_rate,unit,category,raw,seen_at").eq("merchant_code", merchantCode).order("variant_id").range(a, b));
  const seenAt = rows.map(r => r.seen_at).sort().at(-1) ?? null;
  return { rows, seenAt };
}
export async function sha256Hex(text: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("");
}
export function excludedCounts(excluded: CatalogExclusion[]) {
  return { saknar_sku: excluded.filter(e => e.reason === "saknar_sku").length, saknar_pris: excluded.filter(e => e.reason === "saknar_pris").length,
    inaktiv: excluded.filter(e => e.reason === "inaktiv").length, kategori_ej_kassa: excluded.filter(e => e.reason === "kategori_ej_kassa").length };
}
export const sumupCatalogFilename = (profile: CatalogProfile, date: string) => `sumup-katalog-${profile.store_code}-${date}.csv`;
/** Snapshot older than maxMinutes blocks the import file; a merchant never snapshotted (0 rows) may export with empty ids. */
export function snapshotFreshness(seenAt: string | null, rows: number, now: Date, maxMinutes: number) {
  if (!rows || !seenAt) return { ok: true as const };
  return now.getTime() - new Date(seenAt).getTime() <= maxMinutes * 60_000 ? { ok: true as const } : { ok: false as const, snapshot_at: seenAt };
}
