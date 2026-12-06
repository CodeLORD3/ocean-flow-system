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

export async function fetchSumupCatalog(client: CatalogClient, profile: CatalogProfile, now = new Date()): Promise<CatalogData> {
  const date = catalogDate(profile, now);
  const { data: lists, error } = await client.from("pos_price_lists").select("id,name").eq("country_code", profile.country).eq("is_active", true)
    .order("created_at", { ascending: false }).order("id").limit(1);
  if (error) throw error;
  const list = lists?.[0];
  if (!list) return { rows: [], excluded: [], knownSkus: [], listName: null, publishedAt: null, date };
  const [items, products, overrides, vats] = await Promise.all([
    readCatalogPages<{ product_id: string; price_inc_vat: number; valid_from: string; published_at: string | null }>((a, b) => client.from("pos_price_list_items").select("product_id,price_inc_vat,valid_from,published_at").eq("price_list_id", list.id).order("product_id").order("valid_from").order("published_at").range(a, b)),
    readCatalogPages<Omit<CatalogRow, "price" | "vat_rate"> & { id: string; active: boolean | null }>((a, b) => client.from("products").select("id,name,sku,category,unit,barcode,image_url,active,day_price,retail_suggested").order("id").range(a, b)),
    readCatalogPages<{ product_id: string; price_inc_vat: number; valid_from: string; valid_to: string | null }>((a, b) => client.from("pos_store_price_overrides").select("product_id,price_inc_vat,valid_from,valid_to").eq("store_id", profile.store_id).order("valid_from", { ascending: false }).order("id").range(a, b)),
    readCatalogPages<Parameters<typeof resolveVatRate>[0][number]>((a, b) => client.from("vat_rates").select("legal_entity_id,category,rate,valid_from,valid_to").order("valid_from", { ascending: false }).order("id").range(a, b)),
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
export async function sha256Hex(text: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("");
}
export function excludedCounts(excluded: CatalogExclusion[]) {
  return { saknar_sku: excluded.filter(e => e.reason === "saknar_sku").length, saknar_pris: excluded.filter(e => e.reason === "saknar_pris").length,
    inaktiv: excluded.filter(e => e.reason === "inaktiv").length };
}
export const sumupCatalogFilename = (profile: CatalogProfile, date: string) => `sumup-katalog-${profile.store_code}-${date}.csv`;
