import { useEffect, useSyncExternalStore } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  CLOSED_ORDER_STATUSES, UNCOUNTED_SHOP_ORDER_STATUSES, buildEntries, stockholmDay,
  type CoLineRow, type CoOrderRow, type CoProductRow, type LiveCustomerOrders, type ShopLineRow,
} from "@/lib/customerOrderTotals";

export const LIVE_CUSTOMER_ORDERS_KEY = ["live-customer-order-totals"] as const;
const PAGE = 1000;
const ORDER_FIELDS = "id,order_number,store_id,wanted_date,wanted_time,wanted_time_window,status,created_at,archived_at,cancelled_at,handed_over_at";
const LINE_FIELDS = "id,customer_order_id,product_id,free_text_name,shopify_title,quantity_ordered,quantity_packed,unit,pack_status";
const PRODUCT_FIELDS = "id,name,unit,category,parent_product_id,is_production_item";
const SHOP_LINE_FIELDS = "id,product_id,quantity_ordered,status,delivery_date,shop_orders!inner(store_id,status,desired_delivery_date)";

const chunk = <T,>(list: T[], size: number) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

/** Läser alla sidor med stigande id, så att radtaket per fråga aldrig kapar resultatet. */
async function readAll<T extends { id: string }>(page: (afterId: string | null) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  let after: string | null = null;
  for (;;) {
    const { data, error } = await page(after);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
    after = rows[rows.length - 1].id;
  }
}

export interface LiveCustomerOrderData extends LiveCustomerOrders { shopLines: ShopLineRow[] }

export async function fetchLiveCustomerOrders(now = new Date()): Promise<LiveCustomerOrderData> {
  const today = stockholmDay(now);
  const orders = await readAll<CoOrderRow>((after) => {
    let q = supabase.from("customer_orders").select(ORDER_FIELDS)
      .is("archived_at", null).is("cancelled_at", null).is("handed_over_at", null)
      .not("status", "in", `(${CLOSED_ORDER_STATUSES.join(",")})`)
      .gte("wanted_date", today).order("id").limit(PAGE);
    if (after) q = q.gt("id", after);
    return q;
  });

  const lines: CoLineRow[] = [];
  for (const ids of chunk(orders.map((o) => o.id), 100)) {
    lines.push(...await readAll<CoLineRow>((after) => {
      let q = supabase.from("customer_order_lines").select(LINE_FIELDS)
        .in("customer_order_id", ids).neq("pack_status", "struken").gt("quantity_ordered", 0)
        .order("id").limit(PAGE);
      if (after) q = q.gt("id", after);
      return q;
    }));
  }

  const products = new Map<string, CoProductRow>();
  const readProducts = async (ids: string[]) => {
    for (const part of chunk(ids, 200)) {
      const { data, error } = await supabase.from("products").select(PRODUCT_FIELDS).in("id", part);
      if (error) throw new Error(error.message);
      for (const p of (data ?? []) as CoProductRow[]) products.set(p.id, p);
    }
  };
  await readProducts([...new Set(lines.map((l) => l.product_id).filter(Boolean) as string[])]);
  // Förälderns kategori behövs bara när varianten saknar egen.
  await readProducts([...new Set([...products.values()].filter((p) => !p.category?.trim() && p.parent_product_id && !products.has(p.parent_product_id)).map((p) => p.parent_product_id as string))]);

  const shopStatusFilter = `(${UNCOUNTED_SHOP_ORDER_STATUSES.map((s) => `"${s}"`).join(",")})`;
  const readShop = (dated: boolean) => readAll<any>((after) => {
    let q = supabase.from("shop_order_lines").select(SHOP_LINE_FIELDS)
      .not("product_id", "is", null).not("shop_orders.status", "in", shopStatusFilter).order("id").limit(PAGE);
    q = dated ? q.gte("delivery_date", today) : q.is("delivery_date", null).gte("shop_orders.desired_delivery_date", today);
    if (after) q = q.gt("id", after);
    return q;
  });
  const shopRaw = [...await readShop(true), ...await readShop(false)];
  const shopLines: ShopLineRow[] = shopRaw.map((l) => {
    const o = Array.isArray(l.shop_orders) ? l.shop_orders[0] : l.shop_orders;
    return { store_id: o?.store_id, order_status: o?.status ?? null, line_status: l.status ?? null, product_id: l.product_id, quantity_ordered: l.quantity_ordered, delivery_date: l.delivery_date, desired_delivery_date: o?.desired_delivery_date ?? null };
  });

  return { ...buildEntries(orders, lines, products, now), shopLines };
}

/* En delad kanal för alla delar på sidan. */
type Listener = () => void;
let channel: ReturnType<typeof supabase.channel> | null = null;
let users = 0;
let live = false;
let wasLive = false;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<Listener>();
const setLive = (v: boolean) => { if (live !== v) { live = v; listeners.forEach((l) => l()); } };

function acquire(qc: QueryClient) {
  users += 1;
  if (!channel) {
    // Händelser samlas ihop i en sekund, så att en skur av ändringar ger en hämtning.
    const ring = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { timer = null; qc.invalidateQueries({ queryKey: LIVE_CUSTOMER_ORDERS_KEY }); }, 1000);
    };
    wasLive = false;
    channel = supabase
      .channel(`live-customer-orders-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "customer_orders" }, ring)
      .on("postgres_changes", { event: "*", schema: "public", table: "customer_order_lines" }, ring)
      .subscribe((status) => {
        const ok = status === "SUBSCRIBED";
        // Efter ett avbrott kan händelser ha missats.
        if (ok && wasLive) ring();
        if (ok) wasLive = true;
        setLive(ok);
      });
  }
  return () => {
    users -= 1;
    if (users > 0 || !channel) return;
    if (timer) { clearTimeout(timer); timer = null; }
    supabase.removeChannel(channel);
    channel = null;
    setLive(false);
  };
}
const subscribe = (l: Listener) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** Öppna kundbeställningar i butikerna, uppdaterade i realtid. Alla delar delar fråga och kanal. */
export function useLiveCustomerOrderTotals() {
  const qc = useQueryClient();
  useEffect(() => acquire(qc), [qc]);
  const connected = useSyncExternalStore(subscribe, () => live, () => false);
  const query = useQuery({
    queryKey: LIVE_CUSTOMER_ORDERS_KEY,
    queryFn: () => fetchLiveCustomerOrders(),
    refetchInterval: 60_000,
    refetchOnWindowFocus: "always",
    staleTime: 20_000,
  });
  return {
    data: query.data,
    isLoading: query.isLoading,
    error: query.error as Error | null,
    connected,
    fetchedAt: query.dataUpdatedAt ? new Date(query.dataUpdatedAt) : null,
    refetch: query.refetch,
  };
}
