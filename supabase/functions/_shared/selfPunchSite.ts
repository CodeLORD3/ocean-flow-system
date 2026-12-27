/**
 * Val av arbetsplats för personlig mobilstämpling. Ren logik utan databas,
 * delad med testerna.
 *
 * Ordning:
 * 1. Butiken för dagens publicerade pass (det pass som ligger närmast i tid).
 * 2. Utan pass: närmaste arbetsplats inom platsradien, annars en utan platskontroll.
 * 3. Personens egen butik (staff.store_id) avgör lika alternativ.
 * 4. sort_order, därefter namn, så att lika sort_order aldrig ger slumpvis val.
 * Arbetsplatser som bara öppnats via administratörsrätt kommer alltid sist.
 *
 * Före valet sållas arbetsplatserna i eligibleSelfPunchSites: läget
 * listed_only släpper bara in personal i mobile_self_punch_staff_ids, och en
 * arbetsplats för enbart mobilstämpling (self_punch_store_id) räknas till den
 * butiken utan att butikens stämpelklocka ser den.
 */
export interface SelfPunchSite {
  id: string;
  name?: string | null;
  store_id: string | null;
  legal_entity_id?: string | null;
  sort_order?: number | null;
  geofence_lat?: number | null;
  geofence_lng?: number | null;
  geofence_radius_m?: number | null;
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

export interface SelfPunchPosition { lat: number; lng: number }

export const selfPunchSiteHasGeofence = (site: SelfPunchSite): boolean =>
  site.geofence_lat != null && site.geofence_lng != null;

/** Samma avstånd och avrundning som stämplingens slutliga platskontroll. */
export function selfPunchDistanceMetres(position: SelfPunchPosition, site: SelfPunchSite): number {
  const rad = Math.PI / 180;
  const a = Math.sin((site.geofence_lat! - position.lat) * rad / 2) ** 2 +
    Math.cos(position.lat * rad) * Math.cos(site.geofence_lat! * rad) *
    Math.sin((site.geofence_lng! - position.lng) * rad / 2) ** 2;
  return Math.round(6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 100) / 100;
}

export function selfPunchLocationPolicy(sites: SelfPunchSite[], shiftStoreOrder: string[], selected: SelfPunchSite) {
  return {
    requiresLocation: shiftStoreOrder.length > 0 ? selfPunchSiteHasGeofence(selected) : sites.some(selfPunchSiteHasGeofence),
    locationOptional: shiftStoreOrder.length === 0 && sites.some((s) => !selfPunchSiteHasGeofence(s)),
  };
}

export function pickSelfPunchSite<T extends SelfPunchSite>(
  sites: T[],
  opts: { shiftStoreOrder: string[]; homeStoreId: string | null; adminOnly: Set<string>; position?: SelfPunchPosition | null; lookup?: boolean },
): T | null {
  if (!sites.length) return null;
  const shiftRank = (s: T) => {
    const i = s.store_id ? opts.shiftStoreOrder.indexOf(s.store_id) : -1;
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  const adminRank = (s: T) => (s.store_id && opts.adminOnly.has(s.store_id) ? 1 : 0);
  const homeRank = (s: T) => (opts.homeStoreId && s.store_id === opts.homeStoreId ? 0 : 1);
  let candidates = sites;
  let byDistance = false;
  if (opts.shiftStoreOrder.length === 0) {
    const inside = opts.position ? sites.filter((s) => selfPunchSiteHasGeofence(s) &&
      selfPunchDistanceMetres(opts.position!, s) <= (s.geofence_radius_m ?? 150)) : [];
    byDistance = inside.length > 0;
    candidates = byDistance ? inside : sites.filter((s) => !selfPunchSiteHasGeofence(s));
    // Lookup saknar position. Behåll kortet synligt så telefonen kan fråga om den.
    if (!candidates.length && opts.lookup) candidates = sites;
  }
  return [...candidates].sort((a, b) =>
    (byDistance ? selfPunchDistanceMetres(opts.position!, a) - selfPunchDistanceMetres(opts.position!, b) : 0) ||
    shiftRank(a) - shiftRank(b) ||
    adminRank(a) - adminRank(b) ||
    homeRank(a) - homeRank(b) ||
    (a.sort_order ?? 0) - (b.sort_order ?? 0) ||
    String(a.name ?? "").localeCompare(String(b.name ?? ""), "sv") ||
    a.id.localeCompare(b.id)
  )[0] ?? null;
}

export interface SelfPunchSiteRow extends SelfPunchSite {
  self_punch_store_id?: string | null;
  mobile_self_punch_mode?: string | null;
  mobile_self_punch_staff_ids?: string[] | null;
}

/** Butiken arbetsplatsen gäller för vid mobilstämpling. */
export const selfPunchStoreId = (s: SelfPunchSiteRow): string | null => s.store_id ?? s.self_punch_store_id ?? null;

/** Arbetsplatsen finns bara för mobilstämpling: stämplingen bokförs som butikens klocka gör. */
export const isSelfPunchOnlySite = (s: { store_id: string | null; self_punch_store_id?: string | null }): boolean =>
  !s.store_id && !!s.self_punch_store_id;

/**
 * Arbetsplatser personen får mobilstämpla på. store_id i svaret är butiken som
 * gäller för mobilstämplingen. I läget listed_only räcker varken egen butik,
 * pass eller administratörsrätt: bara listad personal släpps in.
 */
export function eligibleSelfPunchSites<T extends SelfPunchSiteRow>(
  sites: T[],
  opts: { staffId: string; storeIds: Set<string> },
): T[] {
  const out: T[] = [];
  for (const site of sites) {
    const store = selfPunchStoreId(site);
    if (!store) continue;
    const listed = (site.mobile_self_punch_staff_ids ?? []).includes(opts.staffId);
    if (site.mobile_self_punch_mode === "listed_only" ? !listed : !(listed || opts.storeIds.has(store))) continue;
    out.push({ ...site, store_id: store });
  }
  return out;
}
