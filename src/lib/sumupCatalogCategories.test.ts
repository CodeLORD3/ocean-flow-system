import { describe, it, expect } from "vitest";
import { mergeSumupCatalog, posCategorySet, selectCatalogRows, excludedCounts, diffCatalog, type CatalogProfile } from "./sumupCatalog";
import { splitPosCategories } from "../../supabase/functions/_shared/pricing/butikspris";
const profile: CatalogProfile = { merchant_code: "T", store_id: "s", store_name: "B", store_code: "b", country: "SE", currency: "SEK", legal_entity_id: "fsab-se", legal_name: "L", timezone: "Europe/Stockholm" };
const cats = posCategorySet([{ category: "Färsk Fisk", in_pos: true }, { category: "Godis & Choklad", in_pos: false }]);
const prod = (id: string, sku: string, category: string, active = true) => ({ id, name: id, sku, category, unit: "st", barcode: null, image_url: null, active, day_price: null, retail_suggested: null });
const items = ["a", "b", "c", "d"].map(id => ({ product_id: id, price_inc_vat: 50, valid_from: "2026-12-01" }));
const products = [prod("a", "FI-1", "Färsk Fisk"), prod("b", "GO-1", "Godis & Choklad"), prod("c", "NY-1", "Ny kategori"), prod("d", "GO-2", "Godis & Choklad", false)];
const sel = () => selectCatalogRows(items, products, [], [], profile, "2026-12-06", cats);
const snap = (sku: string | null, v: string) => ({ item_id: `i${v}`, variant_id: v, sku_norm: sku, barcode: null, raw: { "Item name": `Rad ${v}`, SKU: sku ?? "", "Display item at Checkout? (Yes/No)": "Yes", Price: "50.00" } });
describe("S1g kassasortiment", () => {
  it("utesluter kategori ej i kassan och oviss kategori, inaktiv räknas först", () => {
    const r = sel();
    expect(r.rows.map(x => x.sku)).toEqual(["FI-1"]);
    expect(excludedCounts(r.excluded)).toMatchObject({ kategori_ej_kassa: 2, inaktiv: 1 });
  });
  it("döljrad för känd SKU utanför sortimentet med SumUps id och Display = No", () => {
    const r = sel();
    const { records, stats } = mergeSumupCatalog(r.rows, [snap("FI-1", "1"), snap("GO-1", "2")], r.knownSkus);
    expect(stats.hidden).toBe(1);
    const hidden = records.find(x => x.SKU === "GO-1")!;
    expect(hidden["Display item at Checkout? (Yes/No)"]).toBe("No");
    expect([hidden["Item id (Do not change)"], hidden["Variant id (Do not change)"], hidden["Item name"], hidden.Price]).toEqual(["i2", "2", "Rad 2", "50.00"]);
  });
  it("ingen döljrad för okänd SKU eller rad utan SKU", () => {
    const r = sel();
    const { stats } = mergeSumupCatalog(r.rows, [snap("OKAND-9", "3"), snap(null, "4")], r.knownSkus);
    expect(stats.hidden).toBe(0);
  });
  it("filen räknar både export- och döljrader", () => {
    const r = sel();
    const { records, stats } = mergeSumupCatalog(r.rows, [snap("FI-1", "1"), snap("GO-1", "2"), snap("GO-2", "5")], r.knownSkus);
    expect(records.length).toBe(3);
    expect(stats.updates + stats.creates + stats.hidden).toBe(records.length);
  });
  it("avstämning räknar SKU i kategori ej i kassan som utanför kassasortimentet", () => {
    const r = sel();
    const d = diffCatalog(r.rows, [{ name: "Godis", sku: "GO-1", price: 50 }], r.knownSkus, r.outsidePosSkus);
    expect([d.outsidePos, d.missingInErp]).toEqual([1, 0]);
  });
  it("S1b filtrerar på in_pos", () => {
    const p = (id: string, category: string) => ({ id, sku: id, name: id, category, unit: "kg", active: true, cost_price: 100, day_price: 100, day_price_lots: 1, day_price_updated_at: null, retail_suggested: null });
    const split = splitPosCategories([p("x", "Färsk Fisk"), p("y", "Godis & Choklad"), p("z", "Okänd")], [{ category: "Färsk Fisk", in_pos: true }, { category: "Godis & Choklad", in_pos: false }]);
    expect(split.products.map(x => x.id)).toEqual(["x"]);
    expect(split.outside.map(x => x.id)).toEqual(["y", "z"]);
  });
});
