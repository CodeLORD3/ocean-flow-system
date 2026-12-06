import { describe, it, expect } from "vitest";
import { SUMUP_IMPORT_HEADER, mergeSumupCatalog, sumupImageStatus, type CatalogRow } from "./sumupCatalog";

const row = (image_url: string | null): CatalogRow => ({ name: "Laxpaté", sku: "DE-001", category: "Delikatesser", unit: "kg", price: 380.77, vat_rate: 6, barcode: null, image_url });
const snapRow = (img: string) => ({ item_id: "i1", variant_id: "v1", sku_norm: "DE-001", barcode: null,
  raw: Object.fromEntries(SUMUP_IMPORT_HEADER.map(h => [h, h === "Image 1" ? img : ""])) });

describe("SumUp S1f bildlänkar", () => {
  it.each(["https://cdn.shopify.com/a.jpg", "https://x.se/b.JPEG?v=123", "https://x.supabase.co/storage/c.png", "https://cdn.shopify.com/d.PNG?v=1"])("godtar %s", u => {
    expect(sumupImageStatus(u)).toBe("ok");
    expect(mergeSumupCatalog([row(u)]).records[0]["Image 1"]).toBe(u);
  });
  it("utelämnar webp med och utan frågesträng", () => {
    const r = mergeSumupCatalog([row("https://cdn.shopify.com/a.webp?v=9"), { ...row("https://cdn.shopify.com/b.WEBP"), sku: "DE-002" }]);
    expect(r.records.map(x => x["Image 1"])).toEqual(["", ""]);
    expect(r.stats).toMatchObject({ images_skipped_webp: 2, images_skipped_other: 0 });
  });
  it("utelämnar http och andra format", () => {
    const r = mergeSumupCatalog([row("http://x.se/a.jpg"), { ...row("https://x.se/a.gif"), sku: "DE-002" }]);
    expect(r.records.map(x => x["Image 1"])).toEqual(["", ""]);
    expect(r.stats.images_skipped_other).toBe(2);
  });
  it("känd artikel behåller SumUps bild när Makrilltrades är webp", () => {
    const r = mergeSumupCatalog([row("https://cdn.shopify.com/a.webp?v=9")], [snapRow("https://sumup.example/old.jpg")]);
    expect(r.records[0]["Image 1"]).toBe("https://sumup.example/old.jpg");
    expect(r.stats).toMatchObject({ updates: 1, images_skipped_webp: 1 });
  });
});
