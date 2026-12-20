import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  SLIP_STATUS_FILTERS, buildSlipOrders,
  type SlipLineRow, type SlipOrder, type SlipOrderRow, type SlipProductRow, type SlipStatusFilter,
} from "@/lib/customerOrderPackingSlip";

const PAGE = 500;
const ORDER_FIELDS = "id,order_number,store_id,customer_name_snapshot,customer_phone_snapshot,order_type,wanted_date,wanted_time,wanted_time_window,status,source,note,allergy_note,delivery_street,delivery_postal_code,delivery_city,shopify_order_number,created_at";
const LINE_FIELDS = "id,customer_order_id,product_id,free_text_name,shopify_title,quantity_ordered,quantity_packed,unit,pack_status,note,sort_order";
const PRODUCT_FIELDS = "id,name,unit,category,parent_product_id";

export interface SlipQuery { storeId: string | null; from: string; to: string; status: SlipStatusFilter; excludeHandedOver?: boolean }

const chunk = <T,>(list: T[], size: number) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

/** Läser sida för sida med stigande id, så att varken radtak eller tidsgräns kapar listan. */
async function readAll<T extends { id: string }>(page: (afterId: string | null) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  let after: string | null = null;
  for (;;) {
    const { data, error } = await page(after);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (!rows.length) return out;
    after = rows[rows.length - 1].id;
  }
}

/** Kundbeställningar för alla butiker som användaren får se, med rader. Endast läsning. */
export async function fetchSlipOrders(f: SlipQuery, storeNames: Map<string, string>): Promise<SlipOrder[]> {
  const statuses = SLIP_STATUS_FILTERS[f.status].statuses;
  const orders = await readAll<SlipOrderRow>((after) => {
    let q = supabase.from("customer_orders").select(ORDER_FIELDS)
      .gte("wanted_date", f.from).lte("wanted_date", f.to).order("id").limit(PAGE);
    if (f.storeId) q = q.eq("store_id", f.storeId);
    if (f.excludeHandedOver) q = q.is("handed_over_at", null);
    if (statuses) q = q.in("status", [...statuses]);
    if (f.status === "active" || f.status === "to_pack") q = q.is("archived_at", null).is("cancelled_at", null);
    if (after) q = q.gt("id", after);
    return q;
  });

  const lines: SlipLineRow[] = [];
  for (const ids of chunk(orders.map((o) => o.id), 100)) {
    lines.push(...await readAll<SlipLineRow>((after) => {
      let q = supabase.from("customer_order_lines").select(LINE_FIELDS).in("customer_order_id", ids).order("id").limit(PAGE);
      if (after) q = q.gt("id", after);
      return q;
    }));
  }

  const products = new Map<string, SlipProductRow>();
  const readProducts = async (ids: string[]) => {
    for (const part of chunk(ids, 200)) {
      const { data, error } = await supabase.from("products").select(PRODUCT_FIELDS).in("id", part);
      if (error) throw new Error(error.message);
      for (const p of (data ?? []) as SlipProductRow[]) products.set(p.id, p);
    }
  };
  await readProducts([...new Set(lines.map((l) => l.product_id).filter(Boolean) as string[])]);
  // Förälderns kategori behövs bara när varianten saknar egen.
  await readProducts([...new Set([...products.values()].filter((p) => !p.category?.trim() && p.parent_product_id && !products.has(p.parent_product_id)).map((p) => p.parent_product_id as string))]);

  return buildSlipOrders(orders, lines, products, storeNames);
}

export function useWholesaleCustomerOrders(f: SlipQuery, storeNames: Map<string, string>, enabled = true) {
  return useQuery({
    queryKey: ["wholesale-customer-order-slips", f.storeId, f.from, f.to, f.status, !!f.excludeHandedOver, [...storeNames.entries()]],
    queryFn: () => fetchSlipOrders(f, storeNames),
    enabled: enabled && !!f.from && !!f.to && f.from <= f.to,
    staleTime: 20_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: "always",
  });
}

/** Leveransdag och butik kommer alltid från grossistordern, inte en fristående datumväljare. */
export async function fetchPackingCustomerOrders(order: any) {
  if (!order?.store_id || !/^\d{4}-\d{2}-\d{2}$/.test(order.desired_delivery_date || "")) return [];
  const orders = await fetchSlipOrders({ storeId: order.store_id, from: order.desired_delivery_date, to: order.desired_delivery_date, status: "active", excludeHandedOver: true }, new Map([[order.store_id, order.stores?.name || "Okänd butik"]]));
  return orders.filter(o => o.lines.length > 0);
}
export function usePackingCustomerOrders(order: any, enabled: boolean) {
  return useQuery({ queryKey: ["packing-customer-orders", order?.store_id, order?.desired_delivery_date], queryFn: () => fetchPackingCustomerOrders(order), enabled: enabled && !!order?.store_id && !!order?.desired_delivery_date, staleTime: 0 });
}
