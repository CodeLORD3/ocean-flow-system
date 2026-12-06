import { describe, it, expect } from "vitest";
import { SUMUP_IMPORT_HEADER, analyzeSnapshot, mergeSumupCatalog, parseCsv, parseSumupSnapshotCsv, sumupRecordsToCsv, type CatalogRow } from "./sumupCatalog";
import { snapshotFreshness } from "../../supabase/functions/_shared/sumupCatalog";

const H = SUMUP_IMPORT_HEADER.join(",");
const R1 = "ROBOTTEST Makrill hel,,,,,,,,,,,169.00,,No,6,No,,,,,weight.kilogram,No,,,ROBOTTEST-001,,,,Robottest,Yes,,,,,,,,,No,,,,,,,02ebeaf9-dcc6-4c03-9268-7fa4f6926de0,34d1396c-0593-4a47-b381-e6cf2d31d668";
const R2 = "ROBOTTEST Kalles kaviar 300 g,,,,,,,,,,,39.00,,No,6,No,,,,,,No,,,ROBOTTEST-002,2000000099991,,,Robottest,Yes,,,,,,,,,No,,,,,,,65ae889b-e92f-4cc0-ab3a-466b7ce6c73d,57e848c4-8249-45d9-a7ab-bb02b6f0e8ef";
const snap = (...rows: string[]) => { const r = parseSumupSnapshotCsv(`\uFEFF${[H, ...rows].join("\r\n")}\r\n`); if (!r.ok) throw new Error(r.error); return r.rows; };
const line = (o: Record<string, string>) => SUMUP_IMPORT_HEADER.map(h => o[h] ?? "").map(v => /[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v).join(",");
const lax: CatalogRow = { name: "Laxpaté", sku: "DE-001", category: "Delikatesser", unit: "kg", price: 380.77, vat_rate: 6, barcode: "2000000003290", image_url: null };
const kaviar: CatalogRow = { name: "Kaviar", sku: "BRO-025", category: "Butik", unit: "st", price: 39, vat_rate: 6, barcode: "5701073061039", image_url: null };

describe("SumUp S1e ögonblicksbild och sammanslagning", () => {
  it("läser SumUps export med BOM och CRLF", () => {
    const rows = snap(R1, R2);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ sku_norm: "ROBOTTEST-001", unit: "weight.kilogram", variant_id: "34d1396c-0593-4a47-b381-e6cf2d31d668" });
    expect(rows[1]).toMatchObject({ barcode: "2000000099991", unit: null });
  });
  it("citerade fält med komma i Item name", () => {
    expect(parseCsv('a,b\r\n"Sill, inlagd ""röd""",2\r\n')).toEqual([["a", "b"], ['Sill, inlagd "röd"', "2"]]);
    const rows = snap(line({ "Item name": "Sill, inlagd", SKU: "X", "Item id (Do not change)": "i", "Variant id (Do not change)": "v" }));
    expect(rows[0].item_name).toBe("Sill, inlagd");
  });
  it("avvisar rubrik utan id-kolumner", () => {
    const r = parseSumupSnapshotCsv("Item name,SKU,Price\r\nA,B,1\r\n");
    expect(r.ok).toBe(false);
  });
  it("tom fil med bara rubrik är tom katalog", () => {
    expect(snap()).toEqual([]);
    const { records, stats } = mergeSumupCatalog([lax], []);
    expect(stats).toMatchObject({ updates: 0, creates: 1 });
    expect(records[0]["Item id (Do not change)"]).toBe("");
  });
  it("ägda kolumner skrivs över, övriga och Image 1 behålls från SumUp", () => {
    const rows = snap(line({ "Item name": "Gammal", Price: "1.00", SKU: "de-001", "Description (Online Store and Invoices only)": "Behåll", "Image 1": "https://sumup/bild.jpg", "Modifiers": "M", "Display item in Online Store? (Yes/No)": "Yes", "Item id (Do not change)": "I1", "Variant id (Do not change)": "V1" }));
    const { records, stats } = mergeSumupCatalog([lax], rows);
    expect(stats.updates).toBe(1);
    expect(records[0]).toMatchObject({ "Item name": "Laxpaté", Price: "380.77", Unit: "weight.kilogram", Category: "Delikatesser", Barcode: "2000000003290", SKU: "DE-001",
      "Description (Online Store and Invoices only)": "Behåll", Modifiers: "M", "Image 1": "https://sumup/bild.jpg", "Display item in Online Store? (Yes/No)": "Yes",
      "Item id (Do not change)": "I1", "Variant id (Do not change)": "V1", "Display item at Checkout? (Yes/No)": "Yes", "Variable price? (Yes/No)": "No", "Track inventory? (Yes/No)": "No" });
    expect(mergeSumupCatalog([{ ...lax, image_url: "https://mt/ny.jpg" }], rows).records[0]["Image 1"]).toBe("https://mt/ny.jpg");
  });
  it("dubblett-SKU i SumUp utesluts med båda variant_id", () => {
    const rows = snap(line({ SKU: "DE-001", "Item id (Do not change)": "I1", "Variant id (Do not change)": "V1" }), line({ SKU: "DE-001", "Item id (Do not change)": "I2", "Variant id (Do not change)": "V2" }));
    const { records, stats } = mergeSumupCatalog([lax, kaviar], rows);
    expect(records.map(r => r.SKU)).toEqual(["BRO-025"]);
    expect(stats.excluded_duplicates).toEqual([{ sku: "DE-001", variant_ids: ["V1", "V2"] }]);
    expect(analyzeSnapshot(rows, ["DE-001"]).duplicate_skus).toEqual([{ sku: "DE-001", variant_ids: ["V1", "V2"] }]);
  });
  it("streckkod på annan SKU i SumUp skickas inte", () => {
    const rows = snap(line({ SKU: "TEST-KOLLISION", Barcode: "5701073061039", "Item id (Do not change)": "I9", "Variant id (Do not change)": "V9" }));
    const { records, stats } = mergeSumupCatalog([kaviar], rows);
    expect(records[0].Barcode).toBe("");
    expect(stats.barcode_collisions).toEqual([{ sku: "BRO-025", barcode: "5701073061039", variant_id: "V9" }]);
    expect(analyzeSnapshot(rows, ["BRO-025"]).unknown_skus_count).toBe(1);
  });
  it("samma streckkod två gånger i egen fil skickas bara på första", () => {
    const { records, stats } = mergeSumupCatalog([kaviar, { ...kaviar, sku: "BRO-026" }], []);
    expect(records.map(r => r.Barcode)).toEqual(["5701073061039", ""]);
    expect(stats.barcode_collisions).toEqual([{ sku: "BRO-026", barcode: "5701073061039", variant_id: null }]);
  });
  it("färskhetsspärr 120 min, ingen bild är tillåten", () => {
    const now = new Date("2026-12-06T12:00:00Z");
    expect(snapshotFreshness(null, 0, now, 120).ok).toBe(true);
    expect(snapshotFreshness("2026-12-06T09:00:00Z", 4, now, 120).ok).toBe(false);
    expect(snapshotFreshness("2026-12-06T09:00:00Z", 4, now, 300).ok).toBe(true);
    expect(snapshotFreshness("2026-12-06T11:00:00Z", 4, now, 120).ok).toBe(true);
  });
  it("utfilen har CRLF och BOM", () => {
    const csv = sumupRecordsToCsv(mergeSumupCatalog([lax], []).records);
    expect(csv.startsWith(`\uFEFF${H}\r\n`)).toBe(true);
    expect(csv.endsWith("\r\n")).toBe(true);
  });
});
