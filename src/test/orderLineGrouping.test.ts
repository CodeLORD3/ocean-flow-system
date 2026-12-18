import { describe, expect, it } from "vitest";
import { compareOrderRows, groupOrderRows, orderRowCategory } from "@/lib/orderLineGrouping";
import { buildOrderDocumentPdf } from "@/lib/orderDocumentPdf";

const line = (id: string, category: string | null, name: string) => ({ id, products: { category, name, wholesale_price: 25 }, quantity_ordered: 3.5, quantity_delivered: 2, unit: "kg", priority_note: "Behåll anteckningen" });
describe("grossistens dokumentordning", () => {
  it("samlar upprepade kategorier och sorterar kategori före produktnamn", () => {
    const rows = [line("1", "Sillar", "Senap"), line("2", "Skaldjur", "Räkor"), line("3", "Färsk fisk", "Torsk"), line("4", "Sillar", "Dill"), line("5", "Färsk fisk", "Abborre")];
    const groups = groupOrderRows(rows);
    expect(groups.map(g => [g.category, g.lines.map(l => l.id)])).toEqual([["Skaldjur", ["2"]], ["Färsk fisk", ["5", "3"]], ["Sillar", ["4", "1"]]]);
    expect(groups.map(g => g.lines.length)).toEqual([1, 2, 2]);
  });
  it("sorterar å, ä och ö efter z både inom och mellan kategorier", () => {
    const names = ["Öring", "Älg", "Ål", "Zebra", "Abborre"];
    expect(groupOrderRows(names.map((n, i) => line(String(i), "Fisk", n)))[0].lines.map(l => l.products.name)).toEqual(["Abborre", "Zebra", "Ål", "Älg", "Öring"]);
    expect(groupOrderRows(names.map((n, i) => line(String(i), n, "Vara"))).map(g => g.category)).toEqual(["Abborre", "Zebra", "Ål", "Älg", "Öring"]);
  });
  it("lägger saknad och tom kategori sist under Övrigt", () => {
    expect(groupOrderRows([line("1", null, "Ål"), line("2", " ", "Abborre"), line("3", "Östersjöfisk", "Torsk")]).map(g => [g.category, g.lines.map(l => l.id)])).toEqual([["Östersjöfisk", ["3"]], ["Övrigt", ["2", "1"]]]);
  });
  it("normaliserar kategorier lika i skärmens och utskriftens totallista", () => {
    const rows = [line("1", "Fisk", "A"), line("2", " Fisk ", "B"), line("3", "Fisk", "C"), line("4", " ", "D")];
    const normalized = rows.map(row => ({ name: row.products.name, category: orderRowCategory(row) }));
    expect(normalized.map(row => row.category)).toEqual(["Fisk", "Fisk", "Fisk", "Övrigt"]);
    expect(groupOrderRows(normalized).map(g => [g.category, g.lines.length])).toEqual([["Fisk", 3], ["Övrigt", 1]]);
    expect(rows[1].products.category).toBe(" Fisk ");
  });
  it("bevarar alla originalrader, mängder, priser, summor och anteckningar", () => {
    const rows = [line("1", "Sillar", "Senap"), line("2", "Fisk", "Ål"), line("3", "Fisk", "Ål")];
    const original = structuredClone(rows);
    const sorted = groupOrderRows(rows).flatMap(g => g.lines);
    expect(rows).toEqual(original);
    expect(sorted).toHaveLength(3);
    for (const row of rows) expect(sorted.find(r => r.id === row.id)).toBe(row);
    expect(sorted.reduce((sum, r) => sum + r.quantity_delivered * r.products.wholesale_price, 0)).toBe(150);
    expect(sorted.reduce((sum, r) => sum + r.quantity_ordered, 0)).toBe(10.5);
  });
  it("använder samma ordning för totallistans flata rader", () => {
    expect([{ category: "Övrigt", name: "A" }, { category: "Fisk", name: "Öring" }, { category: "Fisk", name: "Ål" }].sort(compareOrderRows).map(r => r.name)).toEqual(["Ål", "Öring", "A"]);
    expect(groupOrderRows([])).toEqual([]);
  });
  it.each(["packing", "delivery"] as const)("PDF %s får sorterade grupper utan att ändra ordern", kind => {
    const order = { id: "test", shop_order_lines: [line("1", "Sillar", "Senap"), line("2", "Fisk", "Torsk"), line("3", "Fisk", "Abborre")] };
    const original = structuredClone(order);
    const pdf = buildOrderDocumentPdf(order, kind).output();
    expect(pdf.indexOf(String.raw`Fisk \(2 rader\)`)).toBeGreaterThan(-1);
    expect(pdf.indexOf("Abborre")).toBeLessThan(pdf.indexOf("Torsk"));
    expect(pdf.indexOf("Senap")).toBeLessThan(pdf.indexOf("Abborre"));
    expect(order).toEqual(original);
  });
});

describe("kategori från förälderprodukt", () => {
  const variant = (id: string, category: string | null, parent: unknown, name = "Senapssill 3hg burk") => ({ id, products: { category, name, parent } });
  it("använder förälderns kategori när varianten saknar egen", () => {
    expect(orderRowCategory(variant("1", null, { category: "Sillar" }))).toBe("Sillar");
    expect(orderRowCategory(variant("2", " ", [{ category: " Sillar " }]))).toBe("Sillar");
  });
  it("låter egen kategori gå före förälderns och faller tillbaka på Övrigt", () => {
    expect(orderRowCategory(variant("1", "Såser & Röror", { category: "Sillar" }))).toBe("Såser & Röror");
    expect(orderRowCategory(variant("2", null, null))).toBe("Övrigt");
    expect(orderRowCategory(variant("3", null, { category: null }))).toBe("Övrigt");
  });
  it("grupperar varianten med övriga rader i förälderns kategori", () => {
    const rows = [variant("1", "Skaldjur", null, "Räkor"), variant("2", null, { category: "Sillar" }), variant("3", "Sillar", null, "Dillsill"), variant("4", "Skaldjur", null, "Krabba")];
    expect(groupOrderRows(rows).map(g => [g.category, g.lines.map(l => l.id)])).toEqual([["Skaldjur", ["4", "1"]], ["Sillar", ["3", "2"]]]);
  });
  it("blandad order: varje kategori förekommer en gång, i fast plockordning", () => {
    const cats = ["Skaldjur", "Skaldjur", "Rökta Produkter", "Sillar", "Såser & Röror", "Sillar", "Färsk Fisk", "Fiskkonserver & Rom", "Fiskkonserver & Rom", "Färsk Fisk", "Sillar", "Sillar", "Sillar"];
    const groups = groupOrderRows(cats.map((c, i) => variant(String(i), c, null, `Vara ${i}`)));
    expect(groups.map(g => [g.category, g.lines.length])).toEqual([["Skaldjur", 2], ["Färsk Fisk", 2], ["Såser & Röror", 1], ["Sillar", 5], ["Rökta Produkter", 1], ["Fiskkonserver & Rom", 2]]);
  });
});
describe("alla radlistor använder den gemensamma grupperingen", () => {
  it.each(["src/components/PackingSlip.tsx", "src/components/DeliveryNote.tsx", "src/lib/orderDocumentPdf.ts", "src/pages/WholesaleOrders.tsx", "src/pages/Orders.tsx", "src/pages/ShopOrders.tsx"])("%s", async (file) => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(file, "utf8");
    expect(src).toContain("groupOrderRows");
    expect(src).not.toMatch(/sortedCats/);
  });
  it.each(["src/hooks/useShopOrders.ts", "src/pages/ShopOrders.tsx", "src/components/orders/ShopOrderHistory.tsx"])("%s läser förälderns kategori separat", async (file) => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(file, "utf8");
    expect(src).toContain("fetchShopOrdersWithLines");
    expect(src).not.toContain("parent:products");
  });
});

describe("fast kategoriordning", () => {
  const row = (category: string | null, name = "Vara") => ({ products: { category, name } });
  const order = (cats: (string | null)[]) => groupOrderRows(cats.map(c => row(c))).map(g => g.category);
  it("följer Baldvins ordning, övriga alfabetiskt, Övrigt näst sist, emballage sist", () => {
    const expected = ["Skaldjur", "Färsk Fisk", "Såser & Röror", "Sillar", "Rökta Produkter", "Löjrom & Kaviar", "Fiskkonserver & Rom", "Delikatesser", "Varmkök", "Frys", "Konserver & Torkat", "Råvaror & Storhushåll", "Frukt & Grönt", "Bröd & Bakverk", "Mejeri, Ost & Glass", "Ägg", "Övrigt", "Emballage & Förbrukning"];
    expect(order([...expected].reverse())).toEqual(expected);
    expect(order([null, "Emballage & Förbrukning", "Ägg", "Sillar", "Skaldjur", "Bröd & Bakverk"])).toEqual(["Skaldjur", "Sillar", "Bröd & Bakverk", "Ägg", "Övrigt", "Emballage & Förbrukning"]);
  });
  it("matchar kategorinamn utan hänsyn till skiftläge och blanksteg", () => {
    const groups = groupOrderRows([row(" emballage & förbrukning "), row("sillar", "B"), row("FÄRSK FISK"), row("Sillar ", "A"), row("skaldjur")]);
    expect(groups.map(g => [g.category, g.lines.length])).toEqual([["skaldjur", 1], ["FÄRSK FISK", 1], ["Sillar", 2], ["emballage & förbrukning", 1]]);
    expect(groups[2].lines.map(l => l.products.name)).toEqual(["A", "B"]);
  });
});
