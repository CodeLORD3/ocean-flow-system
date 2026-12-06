import { describe, it, expect } from "vitest";
import { SUMUP_IMPORT_HEADER, buildSumupImportCsv, catalogAuditValues, catalogDate, diffCatalog, parseSumupCatalogBuffer, readCatalogPages, selectCatalogRows, sumupCatalogFilename, type CatalogProfile, type CatalogRow } from "./sumupCatalog";
const profile: CatalogProfile = { merchant_code: "TEST", store_id: "store", store_name: "Butik", store_code: "eriksberg", country: "SE", currency: "SEK", legal_entity_id: "fsab-se", legal_name: "Bolag", timezone: "Europe/Stockholm" };
const row: CatalogRow = { name: 'Fisk, "färsk"\nfilé', sku: "FI-1", category: "Fisk", unit: "kg", price: 123.45, vat_rate: 6, barcode: "0123456789012", image_url: "https://example.com/fisk.jpg" };
const parse = (csv: string) => parseSumupCatalogBuffer(new TextEncoder().encode(csv).buffer);
const fields = (r = row) => {
  const csv = buildSumupImportCsv([r], profile);
  return { csv, parsed: parse(csv)[0] };
};
describe("SumUp S1 katalog", () => {
  it("exporterar SumUps 47 exportkolumner och inga varianter", () => {
    expect(SUMUP_IMPORT_HEADER.join(",")).toBe("Item name,Variations,Option set 1,Option 1,Option set 2,Option 2,Option set 3,Option 3,Option set 4,Option 4,Is variation visible? (Yes/No),Price,Cost price,Variable price? (Yes/No),Tax rate (%),On sale in Online Store?,Regular price (before sale),Set up different prices and VAT for takeaway,Takeaway price,Takeaway tax rate,Unit,Track inventory? (Yes/No),Quantity,Low stock threshold,SKU,Barcode,Modifiers,Description (Online Store and Invoices only),Category,Display item at Checkout? (Yes/No),Display colour in POS checkout,Image 1,Image 2,Image 3,Image 4,Image 5,Image 6,Image 7,Display item in Online Store? (Yes/No),SEO title (Online Store only),SEO description (Online Store only),Shipping weight [kg] (Online Store only),Display service in Bookings? (Yes/No),Duration [minutes] (Bookings only),Location [business/customer] (Bookings only),Item id (Do not change),Variant id (Do not change)"); expect(SUMUP_IMPORT_HEADER).toHaveLength(47);
    expect(fields().csv).toContain(',,,,,,,,,,,123.45,,No,6,No,,,,,weight.kilogram,No,,,FI-1,0123456789012,,,Fisk,Yes,,https://example.com/fisk.jpg,,,,,,,No,,,,,,,,\r\n');
  });
  it("behåller BOM, citationstecken, kommatecken och radbrytning", () => {
    const { csv, parsed } = fields();
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain('"Fisk, ""färsk""\nfilé"');
    expect(parsed.name).toBe(row.name);
  });
  it("kg har weight.kilogram men styckvara har tom Unit", () => {
    expect(fields().parsed.unit).toBe("weight.kilogram");
    expect(fields({ ...row, unit: "st" }).parsed.unit).toBeNull();
  });
  it("bara 8 eller 13 siffror accepteras som streckkod inklusive inledande nollor", () => {
    expect(fields().parsed.barcode).toBe("0123456789012");
    expect(fields({ ...row, barcode: "01234567" }).parsed.barcode).toBe("01234567");
    for (const barcode of ["1234567", "123456789", "EAN0123456789012", " 0123456789012"]) expect(fields({ ...row, barcode }).parsed.barcode).toBeNull();
  });
  it("bara https-bild exporteras", () => {
    expect(fields().csv).toContain("https://example.com/fisk.jpg");
    expect(fields({ ...row, image_url: "http://example.com/fisk.jpg" }).csv).not.toContain("http://");
  });
  it("stoppar saknad och dubblerad SKU oavsett skiftläge och blanksteg", () => {
    expect(() => buildSumupImportCsv([{ ...row, sku: " " }], profile)).toThrow("saknar SKU");
    expect(() => buildSumupImportCsv([row, { ...row, sku: " fi-1 " }], profile)).toThrow("Dubblerad SKU");
  });
  it("tom Zollikon-lista ger en fil med bara header utan fel", () => {
    expect(buildSumupImportCsv([], { currency: "CHF" })).toBe(`\uFEFF${SUMUP_IMPORT_HEADER.join(",")}\r\n`);
  });
  it("filnamn och giltighetsdag använder profiltidszon", () => {
    expect(catalogDate(profile, new Date("2026-12-05T23:30:00Z"))).toBe("2026-12-06");
    expect(sumupCatalogFilename(profile, "2026-12-06")).toBe("sumup-katalog-eriksberg-2026-12-06.csv");
  });
  it("gällande butikspris prioriteras, utgånget och framtida ignoreras", () => {
    const p = { ...row, id: "p", active: true };
    const result = selectCatalogRows([{ product_id: "p", price_inc_vat: 100, valid_from: "2026-12-01" }], [p], [{ product_id: "p", price_inc_vat: 90, valid_from: "2026-12-06", valid_to: null }, { product_id: "p", price_inc_vat: 80, valid_from: "2026-12-07", valid_to: null }, { product_id: "p", price_inc_vat: 70, valid_from: "2026-12-01", valid_to: "2026-12-05" }], [], profile, "2026-12-06");
    expect(result.rows[0].price).toBe(90);
  });
  it.each([1, 120])("väljer dagens 149 framför gårdagens %s utan uteslutning eller dubblerad SKU", (oldPrice) => {
    const products = [{ ...row, id: "p", active: true }];
    const result = selectCatalogRows([
      { product_id: "p", price_inc_vat: oldPrice, valid_from: "2026-12-05", published_at: "2026-12-05T12:00:00Z" },
      { product_id: "p", price_inc_vat: 149, valid_from: "2026-12-06", published_at: "2026-12-06T12:00:00Z" },
    ], products, [], [], profile, "2026-12-06");
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].price).toBe(149);
    expect(result.excluded).toEqual([]);
    expect(() => buildSumupImportCsv(result.rows, profile)).not.toThrow();
  });
  it("väljer senaste publicering vid lika giltighetsdatum och ignorerar framtida pris i profiltidszon", () => {
    const items = [
      { product_id: "p", price_inc_vat: 149, valid_from: "2026-12-05T23:30:00Z", published_at: "2026-12-06T12:00:00Z" },
      { product_id: "p", price_inc_vat: 120, valid_from: "2026-12-05T23:30:00Z", published_at: "2026-12-06T11:00:00Z" },
      { product_id: "p", price_inc_vat: 199, valid_from: "2026-12-06T23:30:00Z", published_at: "2026-12-06T13:00:00Z" },
    ];
    const products = [{ ...row, id: "p", active: true }];
    expect(selectCatalogRows(items, products, [], [], profile, "2026-12-06").rows.map(r => r.price)).toEqual([149]);
    expect(selectCatalogRows(items, products, [], [], profile, "2026-12-05").rows).toEqual([]);
  });
  it("utesluter inaktiva, saknad SKU och pris <= 1 utan prisberäkning", () => {
    const products = [{ ...row, id: "a", active: true, price: 1 }, { ...row, id: "b", active: false, price: 100 }, { ...row, id: "c", active: true, price: 100, sku: "" }, { ...row, id: "d", active: true, price: 1.01 }];
    const result = selectCatalogRows(products.map(p => ({ product_id: p.id, price_inc_vat: p.price, valid_from: "2026-12-01" })), products, [], [], profile, "2026-12-06");
    expect(result.rows.map(r => r.product_id)).toEqual(["d"]);
    expect(result.excluded.map(r => r.reason).sort()).toEqual(["inaktiv", "saknar_pris", "saknar_sku"]);
  });
  it("butiksprisets tidsstämplar prövas mot dagens datum i profilens tidszon", () => {
    const products = [{ ...row, id: "p", active: true }];
    const items = [{ product_id: "p", price_inc_vat: 100, valid_from: "2026-12-01" }];
    const overrides = [{ product_id: "p", price_inc_vat: 90, valid_from: "2026-12-05T23:30:00Z", valid_to: "2026-12-06T18:00:00Z" }];
    expect(selectCatalogRows(items, products, overrides, [], profile, "2026-12-06").rows[0].price).toBe(90);
    expect(selectCatalogRows(items, products, overrides, [], profile, "2026-12-05").rows[0].price).toBe(100);
    expect(selectCatalogRows(items, products, overrides, [], profile, "2026-12-07").rows[0].price).toBe(100);
  });
  it("moms tas från produktkategori, bolag först, endast giltiga satser", () => {
    const products = ["Fisk", "Emballage & Förbrukning", "Städ & Hushåll", "Servering på plats"].map((category, i) => ({ ...row, category, id: `${i}`, active: true }));
    const vat = [{ legal_entity_id: null, category: "*", rate: 6, valid_to: "2027-12-31" }, { legal_entity_id: null, category: "Emballage & Förbrukning", rate: 25 }, { legal_entity_id: null, category: "Städ & Hushåll", rate: 25 }, { legal_entity_id: null, category: "Servering på plats", rate: 12 }, { legal_entity_id: null, category: "Fisk", rate: 99, valid_to: "2026-12-05" }];
    const items = products.map(p => ({ product_id: p.id, price_inc_vat: 100, valid_from: "2026-12-01" }));
    const result = selectCatalogRows(items, products, [], vat, profile, "2026-12-06");
    expect(Object.fromEntries(result.rows.map(r => [r.category, r.vat_rate]))).toEqual({ Fisk: 6, "Emballage & Förbrukning": 25, "Städ & Hushåll": 25, "Servering på plats": 12 });
    const ch = selectCatalogRows(items.slice(0, 1), products, [], [...vat, { legal_entity_id: "fsab-ch", category: "*", rate: 2.6 }], { ...profile, legal_entity_id: "fsab-ch", currency: "CHF" }, "2026-12-06");
    expect(ch.rows[0].vat_rate).toBe(2.6);
  });
  it("äldre mall läses på exakta namn: Price är inte Regular price, moms/enhet jämförs separat", () => {
    const pos = parse('Item name,Variant name,SKU,Regular price,Price,Tax rate (%)\r\nAnnat namn,per kg, fi-1 ,999,123.45,6\r\n');
    expect(pos[0].price).toBe(123.45);
    expect(diffCatalog([row], pos).unitDiff).toBe(1);
    expect(diffCatalog([row], pos).priceDiff).toBe(0);
  });
  it("pris tolererar 0.01, inte 0.02, moms och enhet kan avvika samtidigt", () => {
    const p = { name: "Annat namn", sku: " fi-1 ", price: 123.46, vat_rate: 6, unit: "weight.kilogram" };
    expect(diffCatalog([row], [p]).matched).toBe(1);
    const diff = diffCatalog([row], [{ ...p, price: 123.47, vat_rate: 25, unit: "" }]);
    expect([diff.priceDiff, diff.vatDiff, diff.unitDiff]).toEqual([1, 1, 1]);
    expect(diffCatalog([{ ...row, unit: "st" }], [p]).unitDiff).toBe(1);
  });
  it("sju SumUp-rader ger tre träffar, pris/enhet/okänd/utan SKU och en saknad ERP-rad", () => {
    const erp = Array.from({ length: 6 }, (_, i) => ({ ...row, sku: `FI-${i}`, name: `Artikel ${i}` }));
    const pos = erp.slice(0, 5).map((e, i) => ({ name: e.name, sku: e.sku, price: i === 3 ? 130 : e.price, vat_rate: 6, unit: i === 4 ? "" : "weight.kilogram" }));
    pos.push({ name: "Okänd artikel", sku: "OKAND", price: 50, vat_rate: 6, unit: "" }, { name: "Utan SKU", sku: "", price: 50, vat_rate: 6, unit: "" });
    const csv = buildSumupImportCsv(pos.map(p => ({ ...p, sku: p.sku || "temporary", unit: p.unit === "weight.kilogram" ? "kg" : "st" })), profile).replace(",temporary,", ",,");
    const actual = diffCatalog(erp, parse(csv));
    expect([actual.matched, actual.priceDiff, actual.vatDiff, actual.unitDiff, actual.missingInErp, actual.missingSku, actual.missingInPos]).toEqual([3,1,0,1,1,1,1]);
    expect(actual.rows).toHaveLength(8);
    expect(catalogAuditValues(profile, "syntetisk.csv", actual, "tester")).toMatchObject({ merchant_code: "TEST", store_id: "store", legal_entity_id: "fsab-se", matched_count: 3, price_diff_count: 1, vat_diff_count: 0, unit_diff_count: 1, missing_sku_count: 1 });
  });
  it("känd SKU utanför exporten är inte okänd SKU", () => {
    expect(diffCatalog([], [{ name: "Inaktiv", sku: "FI-1", price: 10 }], ["FI-1"]).missingInErp).toBe(0);
  });
  it("paginering läser över 1000 rader och stannar först efter sista sidan", async () => {
    const all = Array.from({ length: 1360 }, (_, i) => ({ id: i }));
    const result = await readCatalogPages(async (a,b) => ({ data: all.slice(a,b+1), error: null }));
    expect(result).toHaveLength(1360);
    expect(result[1359].id).toBe(1359);
  });
});
