import { describe, it, expect } from "vitest";
import { applyParentCategories, nextPageFilter, parentIdsMissingCategory, SHOP_ORDER_PRODUCT_FIELDS } from "@/lib/shopOrderRead";
import { groupOrderRows } from "@/lib/orderLineGrouping";

const orders = () => [{ shop_order_lines: [
  { id: "1", products: { name: "Räkor 500 g", category: null, parent_product_id: "p1" } },
  { id: "2", products: { name: "Lax", category: "Färsk Fisk", parent_product_id: "p2" } },
  { id: "3", products: { name: "Okänd", category: " ", parent_product_id: null } },
  { id: "4", products: null },
] }];

describe("förälderns kategori hämtas separat", () => {
  it("frågan bäddar inte in föräldern men läser parent_product_id", () => {
    expect(SHOP_ORDER_PRODUCT_FIELDS).toContain("parent_product_id");
    expect(SHOP_ORDER_PRODUCT_FIELDS).not.toContain("parent:");
  });
  it("slår bara upp föräldrar för varianter utan egen kategori", () => {
    expect(parentIdsMissingCategory(orders())).toEqual(["p1"]);
  });
  it("varianten grupperas under förälderns kategori", () => {
    const o = applyParentCategories(orders(), new Map([["p1", "Skaldjur"]]));
    const groups = groupOrderRows(o[0].shop_order_lines.filter((l: any) => l.products));
    expect(groups.map(g => [g.category, g.lines.map((l: any) => l.id)])).toEqual([["Skaldjur", ["1"]], ["Färsk Fisk", ["2"]], ["Övrigt", ["3"]]]);
  });
  it("nästa sida fortsätter efter senast lästa order", () => {
    expect(nextPageFilter({ created_at: "2026-12-18T10:00:00+00:00", id: "abc" }))
      .toBe('created_at.lt."2026-12-18T10:00:00+00:00",and(created_at.eq."2026-12-18T10:00:00+00:00",id.lt.abc)');
  });
});
