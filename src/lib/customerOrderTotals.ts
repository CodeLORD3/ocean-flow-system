/**
 * Kundbeställningar summerade för produktionen och inköparen.
 * Ren logik utan databasanrop. Grupperar på varunamn och enhet, eftersom
 * många webbrader saknar produktkoppling.
 */
const TZ = "Europe/Stockholm";
const EPS = 0.005;
export const UNLINKED_CATEGORY = "Webbvaror utan produktkoppling";
export const CLOSED_ORDER_STATUSES = ["avbruten", "forfragan", "levererad", "avhamtad"];
/** Grossistorder som inte räknas som butikens beställning. */
export const UNCOUNTED_SHOP_ORDER_STATUSES = ["Öppen", "Arkiverad", "Avbruten"];

export interface CoOrderRow {
  id: string;
  order_number: string | null;
  store_id: string;
  wanted_date: string;
  wanted_time?: string | null;
  wanted_time_window?: string | null;
  status: string | null;
  created_at: string;
  archived_at?: string | null;
  cancelled_at?: string | null;
  handed_over_at?: string | null;
}
export interface CoLineRow {
  id: string;
  customer_order_id: string;
  product_id: string | null;
  free_text_name?: string | null;
  shopify_title?: string | null;
  quantity_ordered: number | string | null;
  quantity_packed?: number | string | null;
  unit?: string | null;
  pack_status?: string | null;
}
export interface CoProductRow {
  id: string;
  name: string | null;
  unit?: string | null;
  category?: string | null;
  parent_product_id?: string | null;
  is_production_item?: boolean | null;
}
/** En rad i butikens grossistorder, med orderns uppgifter utplattade. */
export interface ShopLineRow {
  store_id: string;
  order_status: string | null;
  line_status: string | null;
  product_id: string | null;
  quantity_ordered: number | string | null;
  delivery_date: string | null;
  desired_delivery_date: string | null;
}

export interface OpenOrder {
  id: string;
  orderNumber: string;
  storeId: string;
  wantedDate: string;
  wantedTime: string;
  createdAt: string;
  isNewToday: boolean;
  isNewYesterday: boolean;
}
/** En räknad orderrad, redo att summeras. */
export interface Entry {
  order: OpenOrder;
  key: string;
  name: string;
  unit: string;
  productId: string | null;
  isProduction: boolean;
  category: string;
  qty: number;
  packed: number;
  closed: number;
}
export interface ItemOrder {
  orderId: string;
  orderNumber: string;
  storeId: string;
  wantedDate: string;
  wantedTime: string;
  qty: number;
  packed: number;
  createdAt: string;
  isNew: boolean;
}
export interface ItemTotal {
  key: string;
  name: string;
  unit: string;
  category: string;
  total: number;
  packed: number;
  remaining: number;
  byStore: Record<string, number>;
  newToday: number;
  newYesterday: number;
  isProduction: boolean;
  /** Minst en rad saknar produktkoppling. */
  unlinked: boolean;
  orders: ItemOrder[];
}
export interface Coverage {
  inStoreOrder: number;
  missing: number;
  /** Mängd på rader utan produktkoppling under samma vara: kan inte stämmas av. */
  unmatched: number;
}

/** Kalenderdag i Stockholm (ÅÅÅÅ-MM-DD) för en tidpunkt. */
export function stockholmDay(at: Date | string): string {
  const d = typeof at === "string" ? new Date(at) : at;
  return new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
export function addDaysIso(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const num = (v: unknown) => Number(v ?? 0) || 0;
const round = (v: number) => Math.round(v * 1000) / 1000;

export function isOpenCustomerOrder(o: CoOrderRow, today: string): boolean {
  if (o.archived_at || o.cancelled_at || o.handed_over_at) return false;
  if (CLOSED_ORDER_STATUSES.includes(o.status ?? "")) return false;
  return !!o.wanted_date && o.wanted_date >= today;
}
export const isCountedLine = (l: CoLineRow) => l.pack_status !== "struken" && num(l.quantity_ordered) > 0;

const wantedTimeOf = (o: CoOrderRow) => (o.wanted_time ? String(o.wanted_time).slice(0, 5) : (o.wanted_time_window ?? "").trim());

export interface LiveCustomerOrders {
  today: string;
  yesterday: string;
  orders: OpenOrder[];
  entries: Entry[];
}

/** Väljer öppna beställningar och räknade rader och sätter namn, enhet och kategori. */
export function buildEntries(
  orders: readonly CoOrderRow[],
  lines: readonly CoLineRow[],
  products: ReadonlyMap<string, CoProductRow>,
  now: Date,
): LiveCustomerOrders {
  const today = stockholmDay(now);
  const yesterday = addDaysIso(today, -1);
  const open = new Map<string, OpenOrder>();
  for (const o of orders) {
    if (!isOpenCustomerOrder(o, today)) continue;
    const created = stockholmDay(o.created_at);
    open.set(o.id, {
      id: o.id,
      orderNumber: o.order_number ?? "",
      storeId: o.store_id,
      wantedDate: o.wanted_date,
      wantedTime: wantedTimeOf(o),
      createdAt: o.created_at,
      isNewToday: created === today,
      isNewYesterday: created === yesterday,
    });
  }
  const entries: Entry[] = [];
  for (const l of lines) {
    const order = open.get(l.customer_order_id);
    if (!order || !isCountedLine(l)) continue;
    const p = l.product_id ? products.get(l.product_id) : undefined;
    const name = (p?.name || l.free_text_name || l.shopify_title || "").trim() || "Okänd vara";
    const unit = (l.unit || p?.unit || "").trim() || "st";
    const qty = num(l.quantity_ordered);
    const done = l.pack_status === "packad";
    const packed = done ? num(l.quantity_packed ?? qty) || qty : num(l.quantity_packed);
    const parent = p?.parent_product_id ? products.get(p.parent_product_id) : undefined;
    const category = l.product_id ? (p?.category || "").trim() || (parent?.category || "").trim() || "Övrigt" : UNLINKED_CATEGORY;
    entries.push({
      order, key: `${name}__${unit}`, name, unit,
      productId: l.product_id ?? null,
      isProduction: !!p?.is_production_item,
      category, qty, packed, closed: done ? qty : 0,
    });
  }
  return { today, yesterday, orders: [...open.values()], entries };
}

/** Summerar rader per vara (namn och enhet). */
export function totalsByItem(entries: readonly Entry[]): ItemTotal[] {
  const map = new Map<string, ItemTotal & { closed: number; linkedCategory: string | null }>();
  for (const e of entries) {
    let it = map.get(e.key);
    if (!it) {
      it = { key: e.key, name: e.name, unit: e.unit, category: e.category, total: 0, packed: 0, remaining: 0, byStore: {}, newToday: 0, newYesterday: 0, isProduction: false, unlinked: false, orders: [], closed: 0, linkedCategory: null };
      map.set(e.key, it);
    }
    it.total += e.qty; it.packed += e.packed; it.closed += e.closed;
    it.remaining += e.closed > 0 ? 0 : Math.max(e.qty - e.packed, 0);
    it.byStore[e.order.storeId] = (it.byStore[e.order.storeId] || 0) + e.qty;
    if (e.order.isNewToday) it.newToday += e.qty;
    if (e.order.isNewYesterday) it.newYesterday += e.qty;
    if (e.isProduction) it.isProduction = true;
    if (!e.productId) it.unlinked = true; else if (!it.linkedCategory) it.linkedCategory = e.category;
    const prev = it.orders.find((x) => x.orderId === e.order.id);
    if (prev) { prev.qty += e.qty; prev.packed += e.packed; }
    else it.orders.push({ orderId: e.order.id, orderNumber: e.order.orderNumber, storeId: e.order.storeId, wantedDate: e.order.wantedDate, wantedTime: e.order.wantedTime, qty: e.qty, packed: e.packed, createdAt: e.order.createdAt, isNew: e.order.isNewToday || e.order.isNewYesterday });
  }
  return [...map.values()].map(({ closed, linkedCategory, ...it }) => {
    for (const k of Object.keys(it.byStore)) it.byStore[k] = round(it.byStore[k]);
    it.orders.sort((a, b) => a.wantedDate.localeCompare(b.wantedDate) || a.wantedTime.localeCompare(b.wantedTime) || a.orderNumber.localeCompare(b.orderNumber));
    return {
      ...it,
      category: linkedCategory ?? it.category,
      total: round(it.total), packed: round(it.packed),
      remaining: round(it.remaining),
      newToday: round(it.newToday), newYesterday: round(it.newYesterday),
    };
  });
}

/** Butikens beställda mängd per butik och produkt, för leveransdagar från och med `from` till och med `to`. */
export function shopOrderedByStoreProduct(lines: readonly ShopLineRow[], from: string, to: string | null): Map<string, number> {
  const out = new Map<string, number>();
  for (const l of lines) {
    if (!l.product_id || UNCOUNTED_SHOP_ORDER_STATUSES.includes(l.order_status ?? "")) continue;
    if (l.line_status === "Ej tillgänglig") continue;
    const day = l.delivery_date || l.desired_delivery_date;
    if (!day || day < from || (to && day > to)) continue;
    const k = `${l.store_id}|${l.product_id}`;
    out.set(k, (out.get(k) || 0) + num(l.quantity_ordered));
  }
  return out;
}

/**
 * Täckning per vara: hur mycket av kundbeställt som ryms i butikens grossistorder.
 * Vara där ingen rad har produktkoppling saknas i svaret: den kan inte stämmas av.
 */
export function coverageByItem(entries: readonly Entry[], shopLines: readonly ShopLineRow[], from: string, to: string | null): Map<string, Coverage> {
  const ordered = shopOrderedByStoreProduct(shopLines, from, to);
  const cust = new Map<string, { key: string; qty: number }>();
  for (const e of entries) {
    if (!e.productId) continue;
    const k = `${e.order.storeId}|${e.productId}|${e.key}`;
    const c = cust.get(k) ?? { key: e.key, qty: 0 };
    c.qty += e.qty; cust.set(k, c);
  }
  // Samma butik och produkt kan ligga under flera enheter: butikens mängd delas inte två gånger.
  const left = new Map(ordered);
  const out = new Map<string, Coverage>();
  for (const [k, c] of cust) {
    const sp = k.split("|").slice(0, 2).join("|");
    const have = left.get(sp) || 0;
    const inOrder = Math.min(c.qty, have);
    left.set(sp, have - inOrder);
    const cov = out.get(c.key) ?? { inStoreOrder: 0, missing: 0, unmatched: 0 };
    cov.inStoreOrder += inOrder; cov.missing += Math.max(c.qty - have, 0);
    out.set(c.key, cov);
  }
  for (const e of entries) { const cov = e.productId ? undefined : out.get(e.key); if (cov) cov.unmatched += e.qty; }
  for (const cov of out.values()) { cov.inStoreOrder = round(cov.inStoreOrder); cov.missing = round(cov.missing); cov.unmatched = round(cov.unmatched); }
  return out;
}

export type PeriodKey = "today" | "tomorrow" | "7d" | "all";
/** Första och sista önskad dag för perioden; `to` null betyder alla kommande. */
export function periodRange(period: PeriodKey, today: string): { from: string; to: string | null } {
  if (period === "today") return { from: today, to: today };
  if (period === "tomorrow") return { from: addDaysIso(today, 1), to: addDaysIso(today, 1) };
  if (period === "7d") return { from: today, to: addDaysIso(today, 6) };
  return { from: today, to: null };
}
export type KindKey = "all" | "production" | "purchase";
export interface EntryFilter { period: PeriodKey; storeId?: string | null; kind?: KindKey; onlyNew?: boolean; search?: string }
/** Rader utan produktkoppling visas i båda varuurvalen, eftersom de inte går att klassa. */
export function filterEntries(entries: readonly Entry[], today: string, f: EntryFilter): Entry[] {
  const { from, to } = periodRange(f.period, today);
  const term = (f.search ?? "").trim().toLocaleLowerCase("sv-SE");
  return entries.filter((e) => {
    if (e.order.wantedDate < from || (to && e.order.wantedDate > to)) return false;
    if (f.storeId && e.order.storeId !== f.storeId) return false;
    if (f.kind === "production" && e.productId && !e.isProduction) return false;
    if (f.kind === "purchase" && e.productId && e.isProduction) return false;
    if (f.onlyNew && !(e.order.isNewToday || e.order.isNewYesterday)) return false;
    return !term || e.name.toLocaleLowerCase("sv-SE").includes(term);
  });
}

export interface StoreStat { storeId: string; open: number; newToday: number; newYesterday: number; latestAt: string | null }
export interface OrderStats extends Omit<StoreStat, "storeId"> { latestStoreId: string | null; byStore: StoreStat[] }
/** Antal öppna och nya beställningar, totalt och per butik. */
export function orderStats(orders: readonly OpenOrder[]): OrderStats {
  const by = new Map<string, StoreStat>();
  const all: OrderStats = { open: 0, newToday: 0, newYesterday: 0, latestAt: null, latestStoreId: null, byStore: [] };
  for (const o of orders) {
    const s = by.get(o.storeId) ?? { storeId: o.storeId, open: 0, newToday: 0, newYesterday: 0, latestAt: null };
    for (const t of [s, all]) {
      t.open += 1;
      if (o.isNewToday) t.newToday += 1;
      if (o.isNewYesterday) t.newYesterday += 1;
    }
    if (!s.latestAt || o.createdAt > s.latestAt) s.latestAt = o.createdAt;
    if (!all.latestAt || o.createdAt > all.latestAt) { all.latestAt = o.createdAt; all.latestStoreId = o.storeId; }
    by.set(o.storeId, s);
  }
  all.byStore = [...by.values()];
  return all;
}

/** Beställningar skapade efter att användaren senast öppnade fliken; första gången räknas dagens. */
export function newSinceSeen(orders: readonly OpenOrder[], seenAt: string | null): number {
  if (!seenAt) return orders.filter((o) => o.isNewToday).length;
  const t = new Date(seenAt).getTime();
  return orders.filter((o) => new Date(o.createdAt).getTime() > t).length;
}
