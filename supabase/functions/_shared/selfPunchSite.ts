/**
 * Val av arbetsplats för personlig mobilstämpling. Ren logik utan databas,
 * delad med testerna.
 *
 * Ordning:
 * 1. Butiken för dagens publicerade pass (det pass som ligger närmast i tid).
 * 2. Personens egen butik (staff.store_id).
 * 3. sort_order, därefter namn, så att lika sort_order aldrig ger slumpvis val.
 * Arbetsplatser som bara öppnats via administratörsrätt kommer alltid sist.
 */
export interface SelfPunchSite {
  id: string;
  name?: string | null;
  store_id: string | null;
  legal_entity_id?: string | null;
  sort_order?: number | null;
}

export interface TodayShift {
  store_id: string | null;
  start_time: string | null;
  end_time: string | null;
}

const minutes = (t: string | null | undefined): number | null => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t ?? ""));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/** Avstånd i minuter från klockslaget till passet (0 under pågående pass). */
function shiftDistance(shift: TodayShift, nowMinutes: number): number {
  const start = minutes(shift.start_time);
  const end = minutes(shift.end_time);
  if (start === null || end === null) return 24 * 60;
  // Pass över midnatt räknas till dygnets slut.
  const stop = end > start ? end : 24 * 60;
  if (nowMinutes < start) return start - nowMinutes;
  if (nowMinutes > stop) return nowMinutes - stop;
  return 0;
}

/** Butikerna för dagens pass, närmast i tid först. */
export function todayShiftStoreOrder(shifts: TodayShift[], nowMinutes: number): string[] {
  const ranked = shifts
    .filter((s) => !!s.store_id)
    .map((s) => ({ store: s.store_id as string, d: shiftDistance(s, nowMinutes), start: minutes(s.start_time) ?? 0 }))
    .sort((a, b) => a.d - b.d || a.start - b.start);
  return [...new Set(ranked.map((r) => r.store))];
}

export function pickSelfPunchSite<T extends SelfPunchSite>(
  sites: T[],
  opts: { shiftStoreOrder: string[]; homeStoreId: string | null; adminOnly: Set<string> },
): T | null {
  if (!sites.length) return null;
  const shiftRank = (s: T) => {
    const i = s.store_id ? opts.shiftStoreOrder.indexOf(s.store_id) : -1;
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  const adminRank = (s: T) => (s.store_id && opts.adminOnly.has(s.store_id) ? 1 : 0);
  const homeRank = (s: T) => (opts.homeStoreId && s.store_id === opts.homeStoreId ? 0 : 1);
  return [...sites].sort((a, b) =>
    shiftRank(a) - shiftRank(b) ||
    adminRank(a) - adminRank(b) ||
    homeRank(a) - homeRank(b) ||
    (a.sort_order ?? 0) - (b.sort_order ?? 0) ||
    String(a.name ?? "").localeCompare(String(b.name ?? ""), "sv") ||
    a.id.localeCompare(b.id)
  )[0];
}
