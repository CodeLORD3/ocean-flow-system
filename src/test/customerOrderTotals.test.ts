import { describe, it, expect } from "vitest";
import {
  UNLINKED_CATEGORY, buildEntries, coverageByItem, filterEntries, newSinceSeen, orderStats, stockholmDay, totalsByItem,
  type CoLineRow, type CoOrderRow, type CoProductRow, type ShopLineRow,
} from "@/lib/customerOrderTotals";

// 00:30 den 19 december i Stockholm.
const NOW = new Date("2026-12-18T23:30:00Z");
const A = "butik-a", B = "butik-b";
const order = (id: string, o: Partial<CoOrderRow> = {}): CoOrderRow => ({ id, order_number: `KB-${id}`, store_id: A, wanted_date: "2026-12-20", status: "bekraftad", created_at: "2026-12-10T10:00:00Z", ...o });
const line = (id: string, orderId: string, l: Partial<CoLineRow> = {}): CoLineRow => ({ id, customer_order_id: orderId, product_id: null, quantity_ordered: 1, unit: "st", pack_status: "opackad", ...l });
const products = new Map<string, CoProductRow>([
  ["p-sill", { id: "p-sill", name: "Senapssill, 300 g", unit: "st", category: "Sillar", is_production_item: true }],
  ["p-lax", { id: "p-lax", name: "Laxfilé", unit: "kg", category: null, parent_product_id: "p-fisk", is_production_item: false }],
  ["p-fisk", { id: "p-fisk", name: "Lax", category: "Färsk Fisk" }],
]);
const totals = (orders: CoOrderRow[], lines: CoLineRow[]) => totalsByItem(buildEntries(orders, lines, products, NOW).entries);
const shop = (l: Partial<ShopLineRow>): ShopLineRow => ({ store_id: A, order_status: "Ny", line_status: null, product_id: "p-sill", quantity_ordered: 0, delivery_date: "2026-12-20", desired_delivery_date: "2026-12-20", ...l });

describe("kundbeställningar summerade", () => {
  it("räknar dagen i Stockholm runt midnatt", () => {
    expect(stockholmDay(NOW)).toBe("2026-12-19");
    expect(stockholmDay("2026-12-18T22:59:00Z")).toBe("2026-12-18");
    expect(stockholmDay("2026-06-30T22:30:00Z")).toBe("2026-07-01");
  });

  it("grupperar rader utan produktkoppling på namn och enhet", () => {
    const res = totals([order("1"), order("2", { store_id: B })], [
      line("a", "1", { free_text_name: "Brantevikssill, 300 g", quantity_ordered: 2 }),
      line("b", "2", { free_text_name: "Brantevikssill, 300 g", quantity_ordered: 3 }),
      line("c", "2", { free_text_name: "Brantevikssill, 300 g", unit: "kg", quantity_ordered: 1 }),
      line("d", "1", { shopify_title: "Ostron Fine de Claire No.3", quantity_ordered: 12 }),
      line("e", "1", { quantity_ordered: 1 }),
    ]);
    const sill = res.find((r) => r.key === "Brantevikssill, 300 g__st")!;
    expect(sill.total).toBe(5);
    expect(sill.unlinked).toBe(true);
    expect(sill.category).toBe(UNLINKED_CATEGORY);
    expect(sill.byStore).toEqual({ [A]: 2, [B]: 3 });
    expect(res.find((r) => r.key === "Brantevikssill, 300 g__kg")!.total).toBe(1);
    expect(res.find((r) => r.name === "Ostron Fine de Claire No.3")!.total).toBe(12);
    expect(res.find((r) => r.name === "Okänd vara")!.total).toBe(1);
  });

  it("tar produktens namn, enhet och kategori, annars förälderns kategori", () => {
    const res = totals([order("1")], [line("a", "1", { product_id: "p-lax", unit: null, free_text_name: "Annat namn", quantity_ordered: 1.5 }), line("b", "1", { product_id: "p-sill" })]);
    const lax = res.find((r) => r.name === "Laxfilé")!;
    expect(lax).toMatchObject({ unit: "kg", category: "Färsk Fisk", isProduction: false, unlinked: false, total: 1.5 });
    expect(res.find((r) => r.name === "Senapssill, 300 g")).toMatchObject({ category: "Sillar", isProduction: true });
  });

  it("räknar inte strukna rader eller rader utan mängd", () => {
    const res = totals([order("1")], [
      line("a", "1", { product_id: "p-sill", quantity_ordered: 4 }),
      line("b", "1", { product_id: "p-sill", quantity_ordered: 9, pack_status: "struken" }),
      line("c", "1", { product_id: "p-sill", quantity_ordered: 0 }),
    ]);
    expect(res).toHaveLength(1);
    expect(res[0].total).toBe(4);
  });

  it("räknar inte avbrutna, utlämnade, arkiverade eller passerade beställningar", () => {
    const orders = [
      order("ok"),
      order("avbruten", { status: "avbruten" }), order("cancel", { cancelled_at: "2026-12-18T10:00:00Z" }),
      order("utlamnad", { handed_over_at: "2026-12-18T10:00:00Z" }), order("avhamtad", { status: "avhamtad" }), order("levererad", { status: "levererad" }),
      order("arkiv", { archived_at: "2026-12-18T10:00:00Z" }), order("forfragan", { status: "forfragan" }),
      order("igar", { wanted_date: "2026-12-18" }), order("idag", { wanted_date: "2026-12-19" }),
    ];
    const live = buildEntries(orders, orders.map((o) => line(`l-${o.id}`, o.id, { product_id: "p-sill" })), products, NOW);
    expect(live.orders.map((o) => o.id).sort()).toEqual(["idag", "ok"]);
    expect(totalsByItem(live.entries)[0].total).toBe(2);
  });

  it("ger rätt packat och kvar", () => {
    const res = totals([order("1"), order("2")], [
      line("a", "1", { product_id: "p-sill", quantity_ordered: 10, pack_status: "packad", quantity_packed: 8 }),
      line("b", "1", { product_id: "p-sill", quantity_ordered: 5, pack_status: "packad", quantity_packed: null }),
      line("c", "2", { product_id: "p-sill", quantity_ordered: 6, quantity_packed: 2 }),
      line("d", "2", { product_id: "p-sill", quantity_ordered: 4 }),
    ]);
    // Packade rader har inget kvar. Öppna rader räknas var för sig.
    expect(res[0].total).toBe(25);
    expect(res[0].packed).toBe(15);
    expect(res[0].remaining).toBe(8);
    expect(res[0].orders.find((o) => o.orderId === "1")).toMatchObject({ qty: 15, packed: 13 });
  });

  it("överpackad rad döljer inte kvar på en annan beställning", () => {
    const res = totals([order("1"), order("2")], [
      line("a", "1", { product_id: "p-lax", unit: "kg", quantity_ordered: 1, pack_status: "packad", quantity_packed: 1.2 }),
      line("b", "2", { product_id: "p-lax", unit: "kg", quantity_ordered: 1 }),
    ]);
    expect(res[0]).toMatchObject({ total: 2, packed: 1.2, remaining: 1 });
  });

  it("delpackad öppen rad minskar kvar även tillsammans med färdigpackade rader", () => {
    const res = totals([order("1"), order("2")], [
      line("a", "1", { product_id: "p-sill", quantity_ordered: 10, pack_status: "packad", quantity_packed: 8 }),
      line("b", "2", { product_id: "p-sill", quantity_ordered: 6, quantity_packed: 2 }),
      line("c", "2", { product_id: "p-sill", quantity_ordered: 1, quantity_packed: 1.2 }),
    ]);
    expect(res[0]).toMatchObject({ total: 17, packed: 11.2, remaining: 4 });
  });

  it("skiljer nytt i dag och i går enligt svensk tid", () => {
    const orders = [
      order("idag", { created_at: "2026-12-18T23:01:00Z" }),
      order("igar", { created_at: "2026-12-18T22:59:00Z", store_id: B }),
      order("gammal", { created_at: "2026-12-17T22:59:00Z" }),
    ];
    const live = buildEntries(orders, [
      line("a", "idag", { product_id: "p-sill", quantity_ordered: 2 }),
      line("b", "igar", { product_id: "p-sill", quantity_ordered: 3 }),
      line("c", "gammal", { product_id: "p-sill", quantity_ordered: 7 }),
    ], products, NOW);
    const it = totalsByItem(live.entries)[0];
    expect([it.newToday, it.newYesterday, it.total]).toEqual([2, 3, 12]);
    const stats = orderStats(live.orders);
    expect(stats).toMatchObject({ open: 3, newToday: 1, newYesterday: 1, latestStoreId: A });
    expect(stats.byStore.find((s) => s.storeId === B)).toMatchObject({ open: 1, newYesterday: 1 });
    expect(newSinceSeen(live.orders, null)).toBe(1);
    expect(newSinceSeen(live.orders, "2026-12-18T22:00:00Z")).toBe(2);
    expect(totalsByItem(filterEntries(live.entries, live.today, { period: "all", onlyNew: true }))[0].total).toBe(5);
  });

  it("filtrerar på period, butik och varutyp men visar alltid okopplade rader", () => {
    const live = buildEntries(
      [order("1", { wanted_date: "2026-12-19" }), order("2", { wanted_date: "2026-12-25", store_id: B }), order("3", { wanted_date: "2026-12-26" })],
      [line("a", "1", { product_id: "p-sill" }), line("b", "1", { product_id: "p-lax" }), line("c", "1", { free_text_name: "Webbvara" }), line("d", "2", { product_id: "p-sill" }), line("e", "3", { product_id: "p-sill" })],
      products, NOW);
    const names = (f: Parameters<typeof filterEntries>[2]) => filterEntries(live.entries, live.today, f).map((e) => `${e.name}@${e.order.id}`);
    expect(names({ period: "today" })).toHaveLength(3);
    expect(names({ period: "tomorrow" })).toHaveLength(0);
    expect(names({ period: "7d" })).toHaveLength(4);
    expect(names({ period: "all" })).toHaveLength(5);
    expect(names({ period: "all", storeId: B })).toEqual(["Senapssill, 300 g@2"]);
    expect(names({ period: "today", kind: "production" })).toEqual(["Senapssill, 300 g@1", "Webbvara@1"]);
    expect(names({ period: "today", kind: "purchase" })).toEqual(["Laxfilé@1", "Webbvara@1"]);
    expect(names({ period: "all", search: "LAX" })).toEqual(["Laxfilé@1"]);
  });
});

describe("täckning mot butikens grossistorder", () => {
  const live = buildEntries(
    [order("1"), order("2", { store_id: B })],
    [line("a", "1", { product_id: "p-sill", quantity_ordered: 10 }), line("b", "2", { product_id: "p-sill", quantity_ordered: 6 }), line("c", "1", { free_text_name: "Webbvara", quantity_ordered: 3 })],
    products, NOW);
  const cov = (lines: ShopLineRow[], to: string | null = "2026-12-25") => coverageByItem(live.entries, lines, live.today, to).get("Senapssill, 300 g__st");

  it("helt täckt", () => expect(cov([shop({ quantity_ordered: 12 }), shop({ store_id: B, quantity_ordered: 6 })])).toEqual({ inStoreOrder: 16, missing: 0, unmatched: 0 }));
  it("delvis täckt, butikens överskott flyttas inte till annan butik", () => expect(cov([shop({ quantity_ordered: 40 }), shop({ store_id: B, quantity_ordered: 2 })])).toEqual({ inStoreOrder: 12, missing: 4, unmatched: 0 }));
  it("ingen order", () => expect(cov([])).toEqual({ inStoreOrder: 0, missing: 16, unmatched: 0 }));
  it("Öppen, Arkiverad och Avbruten order räknas inte, inte heller rader Ej tillgänglig", () => {
    expect(cov([shop({ quantity_ordered: 10, order_status: "Öppen" }), shop({ quantity_ordered: 10, order_status: "Arkiverad" }), shop({ quantity_ordered: 10, order_status: "Avbruten" }), shop({ quantity_ordered: 10, line_status: "Ej tillgänglig" })])).toEqual({ inStoreOrder: 0, missing: 16, unmatched: 0 });
  });
  it("leveransdag är radens, annars orderns, och måste ligga i perioden", () => {
    expect(cov([shop({ quantity_ordered: 4, delivery_date: null }), shop({ quantity_ordered: 3, delivery_date: "2026-12-26" }), shop({ quantity_ordered: 2, delivery_date: "2026-12-18" }), shop({ quantity_ordered: 1, delivery_date: "2026-12-19", desired_delivery_date: "2027-01-01" })])).toEqual({ inStoreOrder: 5, missing: 11, unmatched: 0 });
    expect(cov([shop({ quantity_ordered: 3, delivery_date: "2026-12-30" })], null)).toEqual({ inStoreOrder: 3, missing: 13, unmatched: 0 });
  });
  it("okopplad rad under samma namn som en kopplad vara redovisas som ej avstämd mängd", () => {
    const mixed = buildEntries([order("1")], [line("a", "1", { product_id: "p-sill", quantity_ordered: 4 }), line("b", "1", { free_text_name: "Senapssill, 300 g", quantity_ordered: 2 })], products, NOW);
    expect(totalsByItem(mixed.entries)[0].total).toBe(6);
    expect(coverageByItem(mixed.entries, [shop({ quantity_ordered: 4 })], mixed.today, null).get("Senapssill, 300 g__st")).toEqual({ inStoreOrder: 4, missing: 0, unmatched: 2 });
  });
  it("rad utan produktkoppling kan inte stämmas av", () => {
    expect(coverageByItem(live.entries, [shop({ quantity_ordered: 99 })], live.today, null).has("Webbvara__st")).toBe(false);
  });
});
