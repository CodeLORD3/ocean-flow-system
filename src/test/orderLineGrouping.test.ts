import { describe, expect, it } from "vitest";
import { compareOrderRows, groupOrderRows, orderRowCategory } from "@/lib/orderLineGrouping";
import { buildOrderDocumentPdf } from "@/lib/orderDocumentPdf";

const line = (id: string, category: string | null, name: string) => ({ id, products: { category, name, wholesale_price: 25 }, quantity_ordered: 3.5, quantity_delivered: 2, unit: "kg", priority_note: "Behåll anteckningen" });
describe("grossistens dokumentordning", () => {
  it("samlar upprepade kategorier och sorterar kategori före produktnamn", () => {
    const rows = [line("1", "Sillar", "Senap"), line("2", "Skaldjur", "Räkor"), line("3", "Färsk fisk", "Torsk"), line("4", "Sillar", "Dill"), line("5", "Färsk fisk", "Abborre")];
    const groups = groupOrderRows(rows);
    expect(groups.map(g => [g.category, g.lines.map(l => l.id)])).toEqual([["Färsk fisk", ["5", "3"]], ["Sillar", ["4", "1"]], ["Skaldjur", ["2"]]]);
    expect(groups.map(g => g.lines.length)).toEqual([2, 2, 1]);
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
    expect(pdf.indexOf("Torsk")).toBeLessThan(pdf.indexOf("Senap"));
    expect(order).toEqual(original);
  });
});
