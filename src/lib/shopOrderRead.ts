import { supabase } from "@/integrations/supabase/client";

/** Produktfält som orderlistorna läser. Förälderns kategori hämtas separat, se attachParentCategories. */
export const SHOP_ORDER_PRODUCT_FIELDS = "name, unit, category, parent_product_id, image_url, hs_code, weight_per_piece, wholesale_price";

const PAGE = 100;
const ID_CHUNK = 200;

export function parentIdsMissingCategory(orders: any[]): string[] {
  const ids = new Set<string>();
  for (const o of orders ?? []) for (const l of o?.shop_order_lines ?? []) {
    const p = l?.products;
    if (p && !p.category?.trim() && p.parent_product_id) ids.add(p.parent_product_id);
  }
  return [...ids];
}

export function applyParentCategories(orders: any[], categoryById: Map<string, string | null>): any[] {
  for (const o of orders ?? []) for (const l of o?.shop_order_lines ?? []) {
    const p = l?.products;
    if (p?.parent_product_id && categoryById.has(p.parent_product_id)) p.parent = { category: categoryById.get(p.parent_product_id) ?? null };
  }
  return orders;
}

/**
 * Varianter utan egen kategori får förälderns, i en egen liten fråga.
 * Att bädda in föräldern i orderfrågan gjorde varje sida så tung att den slog i databasens tidsgräns.
 */
export async function attachParentCategories(orders: any[]): Promise<any[]> {
  const ids = parentIdsMissingCategory(orders);
  if (!ids.length) return orders;
  const map = new Map<string, string | null>();
  for (let i = 0; i < ids.length; i += ID_CHUNK) {
    const { data, error } = await supabase.from("products").select("id, category").in("id", ids.slice(i, i + ID_CHUNK));
    if (error) throw error;
    for (const r of data ?? []) map.set(r.id, r.category);
  }
  return applyParentCategories(orders, map);
}

/** Filter för nästa sida: allt som ligger efter den senast lästa ordern i ordningen nyast först. */
export function nextPageFilter(last: { created_at: string; id: string }): string {
  return `created_at.lt."${last.created_at}",and(created_at.eq."${last.created_at}",id.lt.${last.id})`;
}

/**
 * Läser ordrar med rader, nyast först, en sida i taget. Varje sida fortsätter efter den senast
 * lästa ordern (inte med växande offset), så att sena sidor inte blir långsammare än den första.
 */
export async function fetchShopOrdersWithLines(select: string, opts: { storeId?: string | null; includeOpen?: boolean } = {}): Promise<any[]> {
  const all: any[] = [];
  let last: { created_at: string; id: string } | null = null;
  for (;;) {
    let q: any = supabase.from("shop_orders").select(select);
    if (!opts.includeOpen) q = q.neq("status", "Öppen");
    if (opts.storeId) q = q.eq("store_id", opts.storeId);
    if (last) q = q.or(nextPageFilter(last));
    const { data, error } = await q.order("created_at", { ascending: false }).order("id", { ascending: false }).limit(PAGE);
    if (error) throw error;
    const rows: any[] = data ?? [];
    all.push(...rows);
    if (rows.length < PAGE) break;
    last = { created_at: rows[rows.length - 1].created_at, id: rows[rows.length - 1].id };
  }
  return attachParentCategories(all);
}
