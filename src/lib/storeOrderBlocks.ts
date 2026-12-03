/** Tillfälliga beställningsspärrar för butiker (tabellen store_order_blocks). En spärr gäller till och med blocked_until, svensk tid. */
export type StoreOrderBlock = { product_id: string; blocked_until: string };

export function stockholmToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function activeBlockedIds(blocks: StoreOrderBlock[], now: Date = new Date()): Set<string> {
  const today = stockholmToday(now);
  return new Set(blocks.filter((b) => today <= b.blocked_until).map((b) => b.product_id));
}
