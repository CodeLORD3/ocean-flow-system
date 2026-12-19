import { create } from "zustand";
import type { KindKey, PeriodKey } from "@/lib/customerOrderTotals";

export interface LiveCoFilters {
  period: PeriodKey;
  storeId: string | null;
  kind: KindKey;
  onlyNew: boolean;
  search: string;
  mode: "day" | "period";
}
export const LIVE_CO_DEFAULTS: LiveCoFilters = { period: "7d", storeId: null, kind: "all", onlyNew: false, search: "", mode: "day" };

const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* privat läge */ } };
const seenKey = (userId: string) => `liveCustomerOrders.seen.${userId}`;
const collapsedKey = (userId: string, card: string) => `liveCustomerOrders.collapsed.${card}.${userId}`;

interface State {
  filters: LiveCoFilters;
  /** Ökas när något i localStorage ändras, så att alla delar ritas om. */
  version: number;
  setFilters: (patch: Partial<LiveCoFilters>) => void;
  markSeen: (userId: string) => void;
  setCollapsed: (userId: string, card: string, collapsed: boolean) => void;
}
/** Filter och "senast tittat" delas av remsan, fliken och korten på Ordrar från butiker. */
export const useLiveCoState = create<State>((set) => ({
  filters: LIVE_CO_DEFAULTS,
  version: 0,
  setFilters: (patch) => set((s) => ({ filters: { ...s.filters, ...patch } })),
  markSeen: (userId) => { write(seenKey(userId), new Date().toISOString()); set((s) => ({ version: s.version + 1 })); },
  setCollapsed: (userId, card, collapsed) => { write(collapsedKey(userId, card), collapsed ? "1" : "0"); set((s) => ({ version: s.version + 1 })); },
}));
export const readSeen = (userId: string) => read(seenKey(userId));
export const readCollapsed = (userId: string, card: string) => read(collapsedKey(userId, card)) === "1";

const timeFmt = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", hour: "2-digit", minute: "2-digit" });
const dayTimeFmt = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const longDayFmt = new Intl.DateTimeFormat("sv-SE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
export const fmtClock = (iso: string | Date | null) => (iso ? timeFmt.format(new Date(iso)) : "");
/** Klockslag i dag, annars datum och klockslag. */
export const fmtCreated = (iso: string | null, today: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm" }).format(d);
  return day === today ? timeFmt.format(d) : dayTimeFmt.format(d);
};
export const fmtLongDay = (day: string) => longDayFmt.format(new Date(`${day}T12:00:00`));

/** Kortar butiksnamn som delar första ord, så att kolumnrubrikerna får plats. */
export function shortStoreNames(names: Map<string, string>): Map<string, string> {
  const first = new Map<string, number>();
  for (const n of names.values()) { const w = n.split(" ")[0]; first.set(w, (first.get(w) || 0) + 1); }
  const out = new Map<string, string>();
  for (const [id, n] of names) {
    const parts = n.split(" ");
    out.set(id, parts.length > 1 && (first.get(parts[0]) || 0) >= 3 ? parts.slice(1).join(" ") : n);
  }
  return out;
}
