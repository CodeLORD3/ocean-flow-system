import { describe, it, expect } from "vitest";
import {
  SLIP_STATUS_FILTERS, addDays, buildSlipOrders, filterSlipOrders, slipGroups, slipHtml,
  type SlipLineRow, type SlipOrderRow, type SlipProductRow,
} from "@/lib/customerOrderPackingSlip";

const stores = new Map([["a", "Ålstens Fisk"], ["b", "Fiskskaldjur Eriksberg"]]);
const order = (id: string, o: Partial<SlipOrderRow> = {}): SlipOrderRow => ({
  id, order_number: `KB-${id}`, store_id: "a", customer_name_snapshot: "Anna Andersson", customer_phone_snapshot: "070 111 22 33",
  order_type: "upphamtning", wanted_date: "2026-12-21", wanted_time: "11:00:00", wanted_time_window: null, status: "bekraftad",
  source: "shopify", note: null, allergy_note: null, delivery_street: null, delivery_postal_code: null, delivery_city: null,
  shopify_order_number: null, created_at: "2026-12-16T13:05:00Z", ...o,
});
const line = (id: string, orderId: string, l: Partial<SlipLineRow> = {}): SlipLineRow => ({
  id, customer_order_id: orderId, product_id: null, free_text_name: null, shopify_title: null, quantity_ordered: 1,
  quantity_packed: null, unit: null, pack_status: "opackad", note: null, sort_order: 0, ...l,
});
const products = new Map<string, SlipProductRow>([
  ["sill", { id: "sill", name: "Senapssill, 300 g", unit: "st", category: "Sillar", parent_product_id: null }],
  ["rakor", { id: "rakor", name: "Räkor", unit: "kg", category: "skaldjur ", parent_product_id: null }],
  ["lax", { id: "lax", name: "Laxfilé", unit: "kg", category: null, parent_product_id: "fisk" }],
  ["fisk", { id: "fisk", name: "Lax", unit: "kg", category: "Färsk Fisk", parent_product_id: null }],
  ["pase", { id: "pase", name: "Påse", unit: "st", category: "Emballage & Förbrukning", parent_product_id: null }],
  ["ost", { id: "ost", name: "Ost", unit: "st", category: "Mejeri", parent_product_id: null }],
]);

describe("kundbeställning som packsedel", () => {
  it("grupperar raderna i grossistpacksedelns fasta kategoriordning", () => {
    const [o] = buildSlipOrders([order("1")], [
      line("a", "1", { product_id: "pase" }), line("b", "1", { free_text_name: "Brantevikssill, 300 g" }),
      line("c", "1", { product_id: "ost" }), line("d", "1", { product_id: "sill" }),
      line("e", "1", { product_id: "lax" }), line("f", "1", { product_id: "rakor" }),
    ], products, stores);
    expect(slipGroups(o).map((g) => g.category)).toEqual(["skaldjur", "Färsk Fisk", "Sillar", "Mejeri", "Övrigt", "Emballage & Förbrukning"]);
  });

  it("använder förälderns kategori och varans namn och enhet", () => {
    const [o] = buildSlipOrders([order("1")], [line("e", "1", { product_id: "lax", quantity_ordered: "1.5" })], products, stores);
    expect(o.lines[0]).toMatchObject({ name: "Laxfilé", category: "Färsk Fisk", unit: "kg", ordered: 1.5, unlinked: false });
  });

  it("namnger rader utan produktkoppling efter fritext, annars webbtitel", () => {
    const [o] = buildSlipOrders([order("1")], [
      line("a", "1", { free_text_name: "Brantevikssill, 300 g", shopify_title: "x" }),
      line("b", "1", { shopify_title: "Ostron Fine de Claire No.3", unit: "st" }), line("c", "1"),
    ], products, stores);
    expect(o.lines.map((l) => l.name).sort()).toEqual(["Brantevikssill, 300 g", "Okänd vara", "Ostron Fine de Claire No.3"]);
    expect(o.lines.every((l) => l.unlinked && l.category === null && l.unit === "st")).toBe(true);
  });

  it("tar inte med strukna rader eller rader utan mängd", () => {
    const [o] = buildSlipOrders([order("1")], [
      line("a", "1", { product_id: "sill", pack_status: "struken" }), line("b", "1", { product_id: "sill", quantity_ordered: 0 }),
      line("c", "1", { product_id: "rakor" }),
    ], products, stores);
    expect(o.lines.map((l) => l.id)).toEqual(["c"]);
  });

  it("visar packat bara när något är packat", () => {
    const [o] = buildSlipOrders([order("1")], [
      line("a", "1", { product_id: "sill", quantity_ordered: 2, pack_status: "packad" }),
      line("b", "1", { product_id: "rakor", quantity_ordered: 2, quantity_packed: 1.4 }),
      line("c", "1", { product_id: "lax", quantity_ordered: 2, quantity_packed: 0 }),
    ], products, stores);
    const packed = Object.fromEntries(o.lines.map((l) => [l.id, l.packed]));
    expect(packed).toEqual({ a: 2, b: 1.4, c: null });
  });

  it("sorterar på hämtdatum, tid, butik och ordernummer; order utan tid sist den dagen", () => {
    const res = buildSlipOrders([
      order("4", { wanted_time: null }), order("3", { wanted_time: "09:00:00", store_id: "b" }),
      order("2", { wanted_time: "09:00:00" }), order("1", { wanted_date: "2026-12-22", wanted_time: "08:00:00" }),
      order("5", { wanted_time: null, wanted_time_window: "14:00" }),
    ], [], products, stores);
    expect(res.map((o) => o.id)).toEqual(["3", "2", "5", "4", "1"]);
    expect(res[2].wantedTime).toBe("14:00");
  });

  it("skriver butik, kund, telefon, hämtdatum, ordernummer och anteckning på packsedeln", () => {
    const [o] = buildSlipOrders([order("1", { note: "Ring vid ankomst", shopify_order_number: "#3012" })], [line("a", "1", { product_id: "sill", quantity_ordered: 3, note: "Extra dill" })], products, stores);
    const html = slipHtml([o], new Date("2026-12-20T07:00:00Z"));
    for (const t of ["Butik som beställt", "Ålstens Fisk", "Anna Andersson", "070 111 22 33", "Hämtdatum", "måndag 21 december 2026", "kl. 11:00", "KB-1", "#3012", "Kundens anteckning", "Ring vid ankomst", "Sillar (1 rad)", "Senapssill, 300 g", "3 st", "Extra dill", "16 december 2026", "14:05", "08:00"]) expect(html).toContain(t);
    expect(html).not.toMatch(/[–—]/);
  });

  it("ger en sida per order och skriver Leveransdatum för leverans", () => {
    const list = buildSlipOrders([order("1"), order("2", { order_type: "leverans", delivery_street: "Storgatan 1", delivery_postal_code: "411 01", delivery_city: "Göteborg" })], [], products, stores);
    const html = slipHtml(list);
    expect(html.match(/<section class="slip">/g)).toHaveLength(2);
    expect(html).toContain("break-after:page");
    expect(html).toContain("Leveransdatum");
    expect(html).toContain("Storgatan 1, 411 01 Göteborg");
  });

  it("släpper inte igenom html från kundens text", () => {
    const [o] = buildSlipOrders([order("1", { customer_name_snapshot: "<script>x</script>", note: "a <b>b</b>" })], [], products, stores);
    const html = slipHtml([o]);
    expect(html).not.toContain("<script>x");
    expect(html).toContain("&lt;script&gt;x");
    expect(html).not.toContain("<b>b</b>");
  });

  it("hittar inte på uppgifter som saknas", () => {
    const [o] = buildSlipOrders([order("1", { customer_name_snapshot: null, customer_phone_snapshot: " ", store_id: "okand", order_number: null })], [], products, stores);
    expect(o).toMatchObject({ customerName: "Namn saknas", customerPhone: "", storeName: "Okänd butik" });
    expect(slipHtml([o])).toContain("Telefon saknas");
  });

  it("söker på kund, telefon, ordernummer och butik", () => {
    const list = buildSlipOrders([order("1"), order("2", { customer_name_snapshot: "Bo Ek", store_id: "b" })], [], products, stores);
    expect(filterSlipOrders(list, "bo ").map((o) => o.id)).toEqual(["2"]);
    expect(filterSlipOrders(list, "111 22").length).toBe(2);
    expect(filterSlipOrders(list, "eriksberg").map((o) => o.id)).toEqual(["2"]);
    expect(filterSlipOrders(list, "").length).toBe(2);
  });

  it("har statusfilter och dagräkning över årsskiftet", () => {
    expect(SLIP_STATUS_FILTERS.active.statuses).toEqual(["ny", "bekraftad", "packad", "delvis_utlamnad"]);
    expect(SLIP_STATUS_FILTERS.all.statuses).toBeNull();
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});
