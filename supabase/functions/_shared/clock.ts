/**
 * Delad serverlogik för stämpelklockan (etapp 2).
 *
 * All klocklogik ligger här och i klockans edge functions. Klockklienten har
 * ingen tabellåtkomst — den har bara en stationstoken.
 *
 * Personnummer hanteras aldrig i klartext utanför en enskild request: värdet
 * hashas direkt (samma algoritm som public.pnr_hash) och används endast för
 * uppslag. Inget svar och ingen logg innehåller fullständigt personnummer.
 */
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { eligibleSelfPunchSites, isSelfPunchOnlySite, pickSelfPunchSite, selfPunchLocationPolicy, todayShiftStoreOrder, type SelfPunchPosition, type SelfPunchSiteRow, type TodayShift } from "./selfPunchSite.ts";

// Förhandsvisningen (*.lovableproject.com) måste också få tala med klockan,
// annars går det inte att aktivera eller stämpla när man provar i Lovable.
const ALLOWED_ORIGIN_SUFFIXES = [".lovable.app", ".lovableproject.com", ".makrilltrade.com"];
const ALLOWED_PRIMARY_ORIGIN = "https://makrilltrade.com";
const ALLOWED_ORIGINS = new Set([
  "https://makrilltrade.com",
  "https://www.makrilltrade.com",
  "https://ocean-flow-system.lovable.app",
  "http://localhost:8080",
]);

export function corsHeaders(req: Request) {
  const origin = req.headers.get("Origin") ?? "";
  const allowed =
    ALLOWED_ORIGINS.has(origin) || ALLOWED_ORIGIN_SUFFIXES.some((s) => origin.endsWith(s));
  return {
    // Ingen wildcard: en okänd origin får aldrig tala med klockans funktioner.
    "Access-Control-Allow-Origin": allowed && origin ? origin : ALLOWED_PRIMARY_ORIGIN,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-clock-session",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

export const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json" },
  });

export function service(): SupabaseClient {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

const enc = new TextEncoder();

async function sha256Hex(value: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", enc.encode(value));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Samma normalisering som public.normalize_pnr: 10 siffror (YYMMDDNNNN). */
export function normalizePnr(raw: string): string | null {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length === 12) return digits.slice(2);
  if (digits.length === 10) return digits;
  return null;
}

/** Samma hash som public.pnr_hash. */
export const pnrHash = (pnr: string) => sha256Hex(`SE:${pnr}`);

/**
 * Samma hash som public.clock_code_hash: bindestreck, mellanslag och andra
 * tecken räknas bort, så koden får skrivas med eller utan bindestreck.
 */
export const clockCodeHash = (code: string) =>
  sha256Hex(`CLOCK:${(code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "")}`);

export const sessionTokenHash = (token: string) => sha256Hex(`CLOCKSESSION:${token}`);

export function maskPnr(pnr10: string): string {
  return `${pnr10.slice(0, 6)}-****`;
}

export function randomToken(bytes = 32): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * En station står uppmonterad i butiken och ska inte kräva ny aktiveringskod
 * efter omstart eller en ledig helg. Sessionen förnyas i 30-dagarssteg och
 * lever som mest ett år. Stationen stoppas i stället genom att kontoret
 * återkallar den eller roterar koden.
 */
export const SESSION_TTL_MINUTES = 43_200;
export const SESSION_ABSOLUTE_MINUTES = 525_600;

export interface Station {
  id: string;
  name: string;
  store_id: string | null;
  legal_entity_id: string | null;
  status: string;
  profile: ClockProfile;
}

export interface ClockProfile {
  /** Avrundning för löneunderlag. Faktisk stämplingstid sparas alltid orörd. */
  rounding?: { mode?: string; step?: number; direction?: string };
  tolerance_minutes?: number;
}

/** Läser stationstoken från header eller body och förnyar sessionen. */
export async function requireStation(
  db: SupabaseClient,
  req: Request,
  body: Record<string, unknown>,
): Promise<{ station: Station; sessionId: string; expiresAt: string } | null> {
  const token =
    (req.headers.get("x-clock-session") ?? "") || String(body.session_token ?? "");
  if (!token) return null;
  const hash = await sessionTokenHash(token);
  const { data: session } = await db
    .from("clock_station_sessions")
    .select("id, station_id, expires_at, absolute_expires_at, created_at")
    .eq("token_hash", hash)
    .maybeSingle();
  if (!session) return null;

  const now = Date.now();
  const absolute = new Date(
    (session.absolute_expires_at as string | null) ??
      new Date(new Date(session.created_at as string).getTime() + SESSION_ABSOLUTE_MINUTES * 60_000),
  ).getTime();
  const expired = new Date(session.expires_at as string).getTime() < now || absolute < now;
  if (expired) {
    await db.from("clock_station_sessions").delete().eq("id", session.id);
    return null;
  }
  const { data: station } = await db
    .from("clock_stations")
    .select("id, name, store_id, legal_entity_id, status, profile")
    .eq("id", session.station_id)
    .maybeSingle();
  if (!station || station.status !== "active") return null;

  // Förnyelsen får aldrig sträcka sig förbi det absoluta taket.
  const expiresAt = new Date(
    Math.min(now + SESSION_TTL_MINUTES * 60_000, absolute),
  ).toISOString();
  await db
    .from("clock_station_sessions")
    .update({ expires_at: expiresAt, last_used_at: new Date().toISOString() })
    .eq("id", session.id);
  await db
    .from("clock_stations")
    .update({ last_seen_at: new Date().toISOString() })
    .eq("id", station.id);

  return { station: station as unknown as Station, sessionId: session.id as string, expiresAt };
}

/** Spärrar endast misslyckade uppslag: fem fel i samma minut ger 60 sekunder. */
export async function checkRateLimit(db: SupabaseClient, stationId: string): Promise<boolean> {
  const { data } = await db
    .from("clock_rate_limits")
    .select("blocked_until")
    .eq("station_id", stationId)
    .not("blocked_until", "is", null)
    .order("minute_bucket", { ascending: false })
    .limit(1)
    .maybeSingle();
  return !data?.blocked_until || new Date(String(data.blocked_until)).getTime() <= Date.now();
}

/** Registrerar ett fel. Lyckade uppslag måste anropa resetFailedLookup. */
export async function registerFailedLookup(db: SupabaseClient, stationId: string, max = 5): Promise<void> {
  const bucket = new Date(Math.floor(Date.now() / 60_000) * 60_000).toISOString();
  const { data } = await db.from("clock_rate_limits").select("attempts, failure_count").eq("station_id", stationId).eq("minute_bucket", bucket).maybeSingle();
  const failures = ((data?.failure_count as number | undefined) ?? 0) + 1;
  await db.from("clock_rate_limits").upsert({
    station_id: stationId,
    minute_bucket: bucket,
    attempts: ((data?.attempts as number | undefined) ?? 0) + 1,
    failure_count: failures,
    blocked_until: failures >= max ? new Date(Date.now() + 60_000).toISOString() : null,
  }, { onConflict: "station_id,minute_bucket" });
}

export async function resetFailedLookup(db: SupabaseClient, stationId: string): Promise<void> {
  await db.from("clock_rate_limits").update({ failure_count: 0, blocked_until: null }).eq("station_id", stationId);
}

/** Avrundar enligt stationsprofilen. */
export function applyRounding(iso: string, profile: ClockProfile): string {
  const r = profile?.rounding ?? {};
  const step = Number(r.step ?? 0);
  if (!r.mode || r.mode === "none" || !step) return iso;
  const ms = step * 60_000;
  const t = new Date(iso).getTime();
  const dir = r.direction ?? "nearest";
  const rounded =
    dir === "up" ? Math.ceil(t / ms) * ms : dir === "down" ? Math.floor(t / ms) * ms : Math.round(t / ms) * ms;
  return new Date(rounded).toISOString();
}

export type PunchType = "in" | "ut" | "rast_start" | "rast_slut";

export const PUNCH_TYPES: PunchType[] = ["in", "ut", "rast_start", "rast_slut"];

/** En journalrad så som klockan behöver läsa den. */
export interface JournalRow {
  id?: string;
  employee_id?: string;
  type: string;
  occurred_at: string;
  corrects_entry_id?: string | null;
  correction_kind?: string | null;
}

/**
 * Journalen är append-only: rättelser läggs som nya rader. Klockan måste därför
 * räkna bort både makulerade original och själva makuleringsraderna, annars
 * läser den en struken stämpling som personens nuvarande läge (och erbjuder då
 * bara "in" fast personen är instämplad, eller tvärtom). Rader med framtida
 * tid får aldrig heller styra nuläget.
 */
export function effectiveEntries<T extends JournalRow>(rows: T[], now = Date.now()): T[] {
  const voided = new Set<string>();
  const superseded = new Set<string>();
  for (const r of rows) {
    if (!r.corrects_entry_id) continue;
    if (r.correction_kind === "void") voided.add(r.corrects_entry_id);
    else superseded.add(r.corrects_entry_id);
  }
  return rows
    .filter((r) => {
      if (r.correction_kind === "void") return false;
      if (r.id && (voided.has(r.id) || superseded.has(r.id))) return false;
      return new Date(r.occurred_at).getTime() <= now;
    })
    .sort((a, b) => new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime());
}

/** Senaste gällande stämpling för en person, eller null. */
export function effectiveLast<T extends JournalRow>(rows: T[], now = Date.now()): T | null {
  const list = effectiveEntries(rows, now);
  return list.length ? list[list.length - 1] : null;
}

/** Är personen inne på ett öppet pass just nu? */
export const isOpenShift = (type: string | null | undefined) =>
  type === "in" || type === "rast_start" || type === "rast_slut";

/** Dagens datum i Stockholm (YYYY-MM-DD). */
export function stockholmToday(now = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Klockslag i Stockholm som minuter efter midnatt. */
export function stockholmMinutesNow(now = new Date()): number {
  const [h, m] = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now).split(":").map(Number);
  return h * 60 + m;
}

export interface SelfPunchContext {
  userId: string;
  employee: { id: string; first_name: string; last_name: string; pnr_masked: string | null; is_active: boolean };
  station: Station;
  workSiteId: string;
  /** Arbetsplatsen finns bara för mobilstämpling; stämplingen bokförs som butikens klocka gör. */
  selfPunchOnlySite?: boolean;
  requiresLocation: boolean;
  locationOptional: boolean;
}

function addDaysIso(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * Personlig mobilstämpling: inloggad personal stämplar från egen telefon via
 * vanliga ERP-inloggningen. Tillåts på arbetsplatser med mobile_self_punch där
 * personen har butiken i en anställning, som staff.store_id, har ett
 * planerat pass där inom ±14 dagar eller Personalkollen-tid där senaste 60 dagarna. Stämplingen går sedan genom samma regler som klockan.
 */
export async function resolveSelfPunch(
  db: SupabaseClient,
  req: Request,
  options: { position?: SelfPunchPosition | null; lookup?: boolean } = {},
): Promise<{ ctx: SelfPunchContext } | { error: string; status: number }> {
  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return { error: "Logga in för att stämpla.", status: 401 };
  const { data: userData, error: userErr } = await db.auth.getUser(auth.slice(7));
  const userId = userData?.user?.id;
  if (userErr || !userId) return { error: "Inloggningen har gått ut. Logga in igen.", status: 401 };

  const { data: staff } = await db.from("staff").select("id, store_id").eq("user_id", userId).maybeSingle();
  if (!staff) return { error: "Du saknar personalkonto för stämpling.", status: 403 };
  const { data: emp } = await db
    .from("employees")
    .select("id, first_name, last_name, pnr_masked, is_active")
    .eq("staff_id", staff.id)
    .maybeSingle();
  if (!emp) return { error: "Ditt konto är inte kopplat till ett personalkort. Kontakta kontoret.", status: 403 };

  const today = stockholmToday();
  const storeIds = new Set<string>();
  if (staff.store_id) storeIds.add(staff.store_id as string);
  const { data: emps } = await db.from("employments").select("store_id, is_active, start_date, end_date").eq("employee_id", emp.id);
  for (const e of emps ?? []) {
    if (e.store_id && e.is_active !== false && (!e.end_date || String(e.end_date) >= today)) storeIds.add(e.store_id as string);
  }
  // Planerat pass i butiken 30 dagar bakåt till 14 dagar framåt (schema och butikens planerade pass).
  const shiftFrom = addDaysIso(today, -30);
  const shiftTo = addDaysIso(today, 14);
  const { data: shifts } = await db.from("shifts").select("store_id").eq("employee_id", emp.id).gte("date", shiftFrom).lte("date", shiftTo);
  for (const s of shifts ?? []) if (s.store_id) storeIds.add(s.store_id as string);
  const { data: planned } = await db.from("staff_planned_shifts").select("store_id").eq("staff_id", staff.id).gte("shift_date", shiftFrom).lte("shift_date", shiftTo);
  for (const s of planned ?? []) if (s.store_id) storeIds.add(s.store_id as string);
  // Personalkollen-tid i butiken senaste 60 dagarna (via kostnadsställe eller arbetsplats).
  const { data: pkStaff } = await db.from("pk_staff").select("url, connection_id").eq("employee_id", emp.id);
  if (pkStaff?.length) {
    const since = new Date(Date.now() - 60 * 86_400_000).toISOString();
    const { data: lts } = await db
      .from("pk_logged_times")
      .select("costgroup_url, workplace_url, connection_id")
      .in("staff_url", pkStaff.map((p) => p.url as string))
      .eq("is_canceled", false)
      .gte("start", since)
      .limit(1000);
    const cgUrls = [...new Set((lts ?? []).map((l) => l.costgroup_url as string).filter(Boolean))];
    const wpUrls = [...new Set((lts ?? []).map((l) => l.workplace_url as string).filter(Boolean))];
    if (cgUrls.length) {
      const { data: cgs } = await db.from("pk_costgroups").select("store_id").in("url", cgUrls);
      for (const c of cgs ?? []) if (c.store_id) storeIds.add(c.store_id as string);
    }
    if (wpUrls.length) {
      const { data: wps } = await db.from("pk_workplaces").select("store_id").in("url", wpUrls);
      for (const w of wps ?? []) if (w.store_id) storeIds.add(w.store_id as string);
    }
  }
  const adminOnly = new Set<string>();
  // Plattformsadministratörer får testa mobilstämpling på alla arbetsplatser där den är påslagen
  // (geofence gäller fortfarande).
  const { data: adminRole } = await db.from("user_roles").select("role").eq("user_id", userId).eq("role", "platform_admin").maybeSingle();
  if (adminRole) {
    const { data: openSites } = await db.from("work_sites").select("store_id").eq("is_active", true).eq("mobile_self_punch", true);
    for (const s of openSites ?? []) if (s.store_id && !storeIds.has(s.store_id as string)) { storeIds.add(s.store_id as string); adminOnly.add(s.store_id as string); }
  }
  // Alla arbetsplatser med mobilstämpling läses (få rader) och sållas i delad
  // logik: uttryckligen listad personal släpps in, och läget listed_only
  // stänger ute alla andra, även administratörer och butikens egen personal.
  const { data: siteRows } = await db
    .from("work_sites")
    .select("id, name, store_id, self_punch_store_id, legal_entity_id, sort_order, mobile_self_punch_mode, mobile_self_punch_staff_ids, geofence_lat, geofence_lng, geofence_radius_m")
    .eq("is_active", true)
    .eq("mobile_self_punch", true)
    .order("sort_order");
  const allSites = (siteRows ?? []) as SelfPunchSiteRow[];
  for (const s of allSites) {
    if (s.store_id && (s.mobile_self_punch_staff_ids ?? []).includes(staff.id as string)) adminOnly.delete(s.store_id);
  }
  const sites = eligibleSelfPunchSites(allSites, { staffId: staff.id as string, storeIds });
  if (sites.length === 0) return { error: "Mobilstämpling är inte öppen för dig.", status: 403 };
  // Dagens publicerade pass avgör arbetsplatsen: den som har pass i Produktionen
  // ska stämpla där, även om en annan arbetsplats har samma sort_order.
  const { data: todayShifts, error: todayShiftErr } = await db
    .from("shifts")
    .select("store_id, start_time, end_time")
    .eq("employee_id", emp.id)
    .eq("date", today)
    .eq("status", "published");
  if (todayShiftErr) return { error: "Kunde inte läsa dagens pass. Försök igen.", status: 503 };
  const shiftStoreOrder = todayShiftStoreOrder((todayShifts ?? []) as TodayShift[], stockholmMinutesNow());
  const site = pickSelfPunchSite(sites, {
    ...options,
    shiftStoreOrder,
    homeStoreId: (staff.store_id as string | null) ?? null,
    adminOnly,
  });
  if (!site) return { error: "Mobilstämpling är inte öppen för din butik.", status: 403 };

  let legalEntityId = (site.legal_entity_id as string | null) ?? null;
  if (!legalEntityId) {
    const { data: store } = await db.from("stores").select("legal_entity_id").eq("id", site.store_id).maybeSingle();
    legalEntityId = (store?.legal_entity_id as string | null) ?? null;
  }
  return {
    ctx: {
      ...selfPunchLocationPolicy(sites, shiftStoreOrder, site),
      userId,
      employee: emp as SelfPunchContext["employee"],
      workSiteId: site.id as string,
      selfPunchOnlySite: isSelfPunchOnlySite(allSites.find((s) => s.id === site.id) ?? site),
      station: { id: "", name: "Mobilstämpling", store_id: site.store_id as string, legal_entity_id: legalEntityId, status: "active", profile: {} },
    },
  };
}

/** Mobilstämpling kontrollerar position när vald arbetsplats har geofence. */
export const SELF_PUNCH_NOTE = "Mobilstämpling (egen inloggning)";
