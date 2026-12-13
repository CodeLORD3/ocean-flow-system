import { describe, expect, it } from "vitest";
import { isPackagingLine, matchProduct } from "../../supabase/functions/_shared/purchasing/foljesedelMatch";
import { buildPostingPlan } from "../../supabase/functions/_shared/purchasing/postingPlan";

describe("beslutade inköpskopplingar", () => {
  it.each(["Returback SRS back", "Emballage", "Pant"])("avvisar %s som emballage", name => {
    expect(isPackagingLine(name)).toBe(true);
  });
  it("avvisar inte mat i förpackning", () => {
    expect(isPackagingLine("Laxnuggets låda Chili/vitlök Savolax")).toBe(false);
  });
  it.each([
    ["Havskatt", "Anarhichas lupus", "Hel Havskatt Svensk"],
    ["Vitling 3", "Merlangius merlangus", "Hel Vitling Svensk"],
  ])("kopplar GFA %s till hel svensk fisk", (name, latin, target) => {
    const products = [
      { id: "se", name: target, sku: "SE", latin_name: latin, unit: "kg" },
      { id: "dk", name: target.replace("Svensk", "Dansk"), sku: "DK", latin_name: latin, unit: "kg" },
      { id: "fil", name: `${name}filé`, sku: "FIL", latin_name: latin, unit: "kg" },
    ];
    expect(matchProduct({ product_name: name, presentation: "Rensad", unit: "kg" }, {
      products, supplierName: "GFA (Göteborgs Fiskauktion)", aliases: [{ alias: name, latin_name: latin }],
    })).toEqual({ productId: "se", method: "latin_alias", needsConfirmation: false });
    expect(matchProduct({ product_name: name, presentation: "Rensad", unit: "kg" }, {
      products, supplierName: "Annan leverantör", aliases: [{ alias: name, latin_name: latin }],
    }).needsConfirmation).toBe(true);
  });
  it("kopplar Räka 1 exakt, inte till skalade räkor", () => {
    expect(matchProduct({ product_name: "Räka 1", unit: "kg", presentation: "Hel" }, {
      aliases: [{ alias: "Räka 1", latin_name: "Pandalus borealis" }],
      products: [
        { id: "one", name: "Räka 1", sku: "FS-001-1", latin_name: "Pandalus borealis", unit: "kg" },
        { id: "peeled", name: "Handskalade räkor", sku: "FS-009", latin_name: "Pandalus borealis", unit: "kg" },
      ],
    }).productId).toBe("one");
  });
  it("fiskägg kopplas till rom, aldrig till hel torsk", () => {
    expect(matchProduct({ product_name: "Torsk Fiskägg", presentation: "Fiskägg", unit: "kg" }, {
      aliases: [{ alias: "Torsk Fiskägg", latin_name: "Gadus morhua" }],
      products: [
        { id: "roe", name: "Torskrom färsk", sku: "TOR-001-ROM", latin_name: "Gadus morhua", unit: "kg" },
        { id: "fish", name: "Hel Torsk 1", sku: "TOR-1", latin_name: "Gadus morhua", unit: "kg" },
      ],
    }).productId).toBe("roe");
  });
  it("Krabba 1 väljer hel kg-variant framför råa klor", () => {
    expect(matchProduct({ product_name: "Krabba 1", presentation: "Hel", unit: "kg" }, {
      aliases: [{ alias: "Krabba 1", latin_name: "Cancer pagurus" }],
      products: [
        { id: "whole", name: "Krabba 1 kg", sku: "FS-008-1-KG", latin_name: "Cancer pagurus", unit: "kg" },
        { id: "claw", name: "Råa Krabbklor L", sku: "FS-007-R-L", latin_name: "Cancer pagurus", unit: "kg" },
      ],
    })).toEqual({ productId: "whole", method: "latin_alias", needsConfirmation: false });
  });
  it("Hummer väljer rå svensk kg-variant, inte kokt kött eller okänd styckvikt", () => {
    expect(matchProduct({ product_name: "Hummer", presentation: "Hel", unit: "kg" }, {
      aliases: [{ alias: "Hummer", latin_name: "Homarus gammarus" }],
      products: [
        { id: "raw", name: "Rå Svensk Hummer kg", sku: "FS-010-RS-KG", latin_name: "Homarus gammarus", unit: "kg" },
        { id: "cooked", name: "Hummerkött kokt", sku: "FS-010-KOT", latin_name: "Homarus gammarus", unit: "kg" },
        { id: "piece", name: "Rå Svensk Hummer 500-600g S", sku: "FS-010-RS-S", latin_name: "Homarus gammarus", unit: "st" },
      ],
    })).toEqual({ productId: "raw", method: "latin_alias", needsConfirmation: false });
  });
  it("500 g skivad lax kan räknas från kilo utan att ändra 150 g-produkten", () => {
    const plan = buildPostingPlan([{ id: "line", product_id: "500", product_name: "Kallrökt lax skivad 500g Savolax", quantity: 5.88, unit: "kg", unit_price: 454 }], {
      products: [{ id: "500", unit: "st", weight_per_piece: 0.5, nominal_weight_kg: 0.5 }],
    });
    expect(plan.blockers).toEqual([]);
    expect(plan.lots[0].quantityKg).toBe(11.76);
    expect(plan.lots[0].unitCost).toBe(227);
  });
  it("sparad Savolax-artikel väljer smak och förpackning före namnlikhet", () => {
    expect(matchProduct({ product_name: "Laxnuggets låda Cognac Savolax", supplier_article_no: "505154" }, {
      supplierId: "savolax", articleMap: [{ supplier_id: "savolax", supplier_article_no: "505154", product_id: "cognac" }],
      products: [{ id: "cognac", name: "Lax Hulda nuggets Cognac Savolax", sku: "RÖ-020-COG", unit: "kg" }],
    })).toEqual({ productId: "cognac", method: "supplier_article", needsConfirmation: false });
  });
});