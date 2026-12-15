import { stockholmDate } from "@/lib/purchaseReportsText";

export const JUL_ORDER_STATUSES = ["Ny", "Pågående", "Packad"];

export interface JulOrder {
  id: string;
  status: string;
  order_week: string;
  desired_delivery_date: string | null;
  stores: { name: string } | null;
  shop_order_lines: { count: number }[];
}

export function julFromDate(now = new Date()): string {
  const today = new Date(`${stockholmDate(now)}T12:00:00Z`);
  today.setUTCDate(today.getUTCDate() - 1);
  return today.toISOString().slice(0, 10);
}

export function selectJulOrders(orders: JulOrder[], from: string): JulOrder[] {
  return orders.filter(order => JUL_ORDER_STATUSES.includes(order.status) &&
    order.desired_delivery_date !== null && order.desired_delivery_date >= from)
    .sort((a, b) => (a.desired_delivery_date ?? "").localeCompare(b.desired_delivery_date ?? "") ||
      (a.stores?.name ?? "").localeCompare(b.stores?.name ?? "", "sv") || a.id.localeCompare(b.id));
}