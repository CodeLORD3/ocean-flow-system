/**
 * Uppslag och stämpling från klockan.
 *
 * mode = "lookup": returnerar förnamn + maskerat personnummer för bekräftelse.
 * mode = "punch": skriver time_entry (append-only journal).
 *
 * Härdningar (revision 2026-09):
 *  - Serverns tid gäller alltid. Enhetens tid godtas bara för offlineköade
 *    stämplingar, och bara inom ett rimligt fönster (14 dygn bakåt, ingen framtid).
 *  - Ogiltigt format avvisas direkt och skapar aldrig provisorisk personal.
 *  - Provisorisk personal skapas bara vid faktisk stämpling, aldrig vid uppslag.
 *  - Spärren för upprepade felförsök gäller okända identiteter, aldrig känd personal.
 *  - Samma person + samma typ inom 90 sekunder ger en enda journalrad (dubbeltryck).
 */
import { autoCloseToCorrect } from "../_shared/autoClose.ts";
import {
  applyRounding,
  checkRateLimit,
  corsHeaders,
  effectiveLast,
  isOpenShift,
  json,
  maskPnr,
  normalizePnr,
  pnrHash,
  PUNCH_TYPES,
  registerFailedLookup,
  resetFailedLookup,
  requireStation,
  resolveSelfPunch,
  SELF_PUNCH_NOTE,
  service,
  type PunchType,
} from "../_shared/clock.ts";

interface EmployeeHit { id: string; first_name: string; last_name: string; pnr_masked: string | null; is_active: boolean; }
interface WorkSite { id: string; name: string; posting_cost_center: string; store_id: string | null; legal_entity_id: string | null; geofence_lat: number | null; geofence_lng: number | null; geofence_radius_m: number; allow_mobile_punch: boolean; self_punch_store_id: string | null; }

const WORK_SITE_COLUMNS =
  "id, name, posting_cost_center, store_id, legal_entity_id, geofence_lat, geofence_lng, geofence_radius_m, allow_mobile_punch, self_punch_store_id";

/** Dubbeltrycksfönster: samma person, samma typ, inom denna tid = samma stämpling. */
const DUPLICATE_WINDOW_MS = 90_000;
/** Hur långt bakåt en offlineköad stämpling får ligga. */
const MAX_OFFLINE_AGE_MS = 14 * 24 * 3600_000;
/** Tillåten klockdrift framåt på enheten. */
const MAX_FUTURE_DRIFT_MS = 120_000;

function numberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function distanceMetres(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180;
  const a = Math.sin((lat2 - lat1) * rad / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin((lng2 - lng1) * rad / 2) ** 2;
  return Math.round(6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 100) / 100;
}

const stockholmClock = (iso: string) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

/** Ogiltiga identifierare ska aldrig bli personalposter. */
function plausibleIdentifier(raw: string): boolean {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 12) return true;
  // Enbart siffror men fel längd = feltryckt personnummer, aldrig kortnummer.
  if (/^\d+$/.test(raw.replace(/[\s-]/g, ""))) return false;
  // Kortnummer/RFID: minst 6 tecken, måste innehålla minst en siffra.
  return /^[A-Za-z0-9-]{6,32}$/.test(raw) && /\d/.test(raw);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json(req, { error: "Ogiltig förfrågan" }, 400); }

  const latitude = numberOrNull(body.punch_lat);
  const longitude = numberOrNull(body.punch_lng);
  if (latitude !== null && (latitude < -90 || latitude > 90) || longitude !== null && (longitude < -180 || longitude > 180)) return json(req, { error: "Ogiltig platsinformation." }, 400);
  const db = service();
  // Personlig mobilstämpling (self_punch): inloggad personal, ingen station.
  const selfPunch = body.self_punch === true;
  let selfWorkSiteId: string | null = null;
  // Arbetsplats som bara finns för mobilstämpling (work_sites.self_punch_store_id).
  let selfPunchOnlySite = false;
  let selfHit: EmployeeHit | null = null;
  let station: import("../_shared/clock.ts").Station;
  let expiresAt: string | null = null;
  let selfRequiresLocation = false;
  let selfLocationOptional = false;
  if (selfPunch) {
    const r = await resolveSelfPunch(db, req, {
      lookup: String(body.mode ?? "lookup") === "lookup",
      position: latitude !== null && longitude !== null ? { lat: latitude, lng: longitude } : null,
    });
    if ("error" in r) return json(req, { error: r.error }, r.status);
    station = r.ctx.station;
    selfWorkSiteId = r.ctx.workSiteId;
    selfPunchOnlySite = r.ctx.selfPunchOnlySite === true;
    selfHit = r.ctx.employee;
    selfRequiresLocation = r.ctx.requiresLocation;
    selfLocationOptional = r.ctx.locationOptional;
  } else {
    const ctx = await requireStation(db, req, body);
    if (!ctx) return json(req, { error: "Stationen är inte aktiverad. Ange aktiveringskod." }, 401);
    station = ctx.station;
    expiresAt = ctx.expiresAt;
  }
  const mode = String(body.mode ?? "lookup");
  const rawIdentifier = selfPunch ? "" : String(body.identifier ?? "").trim();
  const action = String(body.action ?? "") as PunchType;
  // Mobilstämpling köas aldrig offline: servern ska se positionen i stunden.
  const offlineQueued = !selfPunch && body.offline_queued === true;
  if (!selfPunch && !rawIdentifier) return json(req, { error: "Ange personnummer eller kortnummer." }, 400);

  const pnr = selfPunch ? null : normalizePnr(rawIdentifier);

  let hit: EmployeeHit | null = selfHit;
  let hash: string | null = null;
  if (pnr) {
    hash = await pnrHash(pnr);
    const { data } = await db.from("employees").select("id, first_name, last_name, pnr_masked, is_active").eq("pnr_hash", hash).maybeSingle();
    hit = (data as EmployeeHit | null) ?? null;
  }
  if (!hit && !selfPunch) {
    const { data } = await db.from("employees").select("id, first_name, last_name, pnr_masked, is_active").eq("alt_clock_identifier", rawIdentifier).maybeSingle();
    hit = (data as EmployeeHit | null) ?? null;
  }

  // Ogiltigt format som inte heller är ett registrerat kortnummer avvisas här:
  // det ska aldrig skapa avvikelsepost eller provisorisk personal.
  if (!hit && !pnr && !plausibleIdentifier(rawIdentifier)) {
    return json(req, { error: "Personnummer ska vara 10 eller 12 siffror. Kontrollera och försök igen." }, 400);
  }

  // En person som redan är instämplad måste alltid kunna stämpla ut, även om
  // posten är provisorisk eller inaktiverad. Annars står tiden öppen tills
  // nattjobbet stänger den, och personen får inget kvitto på sin utstämpling.
  let openShift = false;
  if (hit && !hit.is_active) {
    const { data: lastRows } = await db
      .from("time_entries")
      .select("id, type, occurred_at, corrects_entry_id, correction_kind")
      .eq("employee_id", hit.id)
      .order("occurred_at", { ascending: false })
      .limit(60);
    openShift = isOpenShift(effectiveLast(lastRows ?? [])?.type);
  }
  const blocked = !hit || (!hit.is_active && !openShift);
  if (selfPunch && blocked) {
    return json(req, { error: "Ditt personalkort är inte aktivt. Kontakta kontoret." }, 403);
  }

  // Spärren för upprepade felförsök gäller bara okända identiteter. Känd
  // personal i kön ska aldrig hindras av någon annans felslag.
  if (blocked && !(await checkRateLimit(db, station.id))) {
    return json(req, { error: "För många felaktiga försök på den här stationen. Vänta en minut." }, 429);
  }

  if (blocked) {
    // Okänd person: stämplingen får inte kastas bort. Vi lägger en post i
    // granskningskön, och vid en faktisk stämpling också en provisorisk
    // personalpost så att tiden kan bokföras och kopplas av chef.
    const pendingRow = {
      pnr_hash: hash,
      pnr_masked: pnr ? maskPnr(pnr) : null,
      identifier_masked: pnr ? null : `****${rawIdentifier.slice(-4)}`,
      station_id: station.id,
      store_id: station.store_id,
      legal_entity_id: station.legal_entity_id,
      stated_name: body.stated_name ? String(body.stated_name).slice(0, 120) : null,
      occurred_at: new Date().toISOString(),
    };
    if (hash) {
      const { data: existing } = await db.from("clock_pending_registrations").select("id, attempts").eq("pnr_hash", hash).eq("status", "pending").maybeSingle();
      if (existing) await db.from("clock_pending_registrations").update({ attempts: ((existing.attempts as number) ?? 1) + 1 }).eq("id", existing.id);
      else await db.from("clock_pending_registrations").insert(pendingRow);
    } else await db.from("clock_pending_registrations").insert(pendingRow);

    await registerFailedLookup(db, station.id);

    // Vid uppslag stannar vi här: ingen provisorisk personal skapas av en felslagen siffra.
    if (mode === "lookup" || !hit) {
      if (mode === "lookup") {
        return json(req, {
          status: "pending_registration",
          message: "Personnummret finns inte i personalregistret. Registreringen ligger nu i avvikelsekön för chefens granskning.",
          expires_at: expiresAt,
        });
      }
      const statedName = body.stated_name ? String(body.stated_name).slice(0, 120).trim() : "";
      const [firstName, ...restName] = statedName.split(/\s+/).filter(Boolean);
      const { data: provisional } = await db
        .from("employees")
        .insert({
          first_name: firstName || "Oidentifierad",
          last_name: restName.join(" ") || (pnr ? maskPnr(pnr) : "stämpling"),
          pnr_hash: hash,
          pnr_masked: pnr ? maskPnr(pnr) : null,
          alt_clock_identifier: pnr ? null : rawIdentifier,
          status: "provisional",
          is_active: false,
          notes: "Provisorisk post skapad av stämpelklockan vid okänd identitet.",
        })
        .select("id, first_name, last_name, pnr_masked, is_active")
        .maybeSingle();
      if (provisional) hit = { ...(provisional as EmployeeHit), is_active: true };
    }

    if (!hit || !hit.is_active) {
      return json(req, { status: "pending_registration", message: "Registrering väntar på godkännande.", expires_at: expiresAt });
    }
  } else if (!selfPunch) {
    await resetFailedLookup(db, station.id);
  }
  if (!hit) return json(req, { error: "Personen hittades inte." }, 404);

  // Behörighet att stämpla: testpersoner, avslutade anställningar och personer
  // utan anställning i stationens bolag ska avvisas med ett tydligt besked.
  // Utstämpling släpps alltid igenom så att ingen kan fastna instämplad.
  {
    const { data: person } = await db
      .from("employees")
      .select("is_test, status")
      .eq("id", hit.id)
      .maybeSingle();
    if (person?.is_test === true) {
      return json(req, { error: "Det här är en testperson i systemet och kan inte stämpla. Kontakta kontoret." }, 403);
    }
    // Företagsledningen arbetar i alla bolag och butiker. Den som är admin i
    // systemet får därför stämpla på vilken klocka som helst — bolagsspärren
    // gäller övrig personal.
    let punchesEverywhere = false;
    {
      const { data: link } = await db.from("employees").select("staff_id").eq("id", hit.id).maybeSingle();
      const staffId = (link?.staff_id as string | null) ?? null;
      if (staffId) {
        const { data: staffRow } = await db.from("staff").select("user_id").eq("id", staffId).maybeSingle();
        const userId = (staffRow?.user_id as string | null) ?? null;
        if (userId) {
          const { data: roles } = await db.from("user_roles").select("role").eq("user_id", userId);
          punchesEverywhere = (roles ?? []).some((r) => r.role === "admin" || r.role === "platform_admin");
        }
      }
    }
    if (!punchesEverywhere && (mode === "lookup" || action !== "ut")) {
      const today = new Date().toISOString().slice(0, 10);
      const { data: employments } = await db
        .from("employments")
        .select("legal_entity_id, is_active, start_date, end_date")
        .eq("employee_id", hit.id);
      const rows = employments ?? [];
      const live = rows.filter(
        (e) =>
          e.is_active === true &&
          (!e.end_date || String(e.end_date) >= today) &&
          (!e.start_date || String(e.start_date) <= today),
      );
      if (rows.length > 0 && live.length === 0) {
        return json(req, { error: "Din anställning är avslutad i systemet. Stämpling är stängd — prata med din chef." }, 403);
      }
      if (station.legal_entity_id && live.length > 0 && !live.some((e) => e.legal_entity_id === station.legal_entity_id)) {
        return json(req, {
          error: "Du har ingen anställning i det bolag den här klockan tillhör. Stämpla på din egen butiks klocka eller säg till chefen.",
        }, 403);
      }
    }
  }

  // Nuläget måste läsas ur den gällande journalen: makulerade rättelser och
  // rader med framtida tid får inte styra vilka knappar klockan visar.
  const { data: recent } = await db
    .from("time_entries")
    .select("id, type, occurred_at, corrects_entry_id, correction_kind, note, station_id, store_id, legal_entity_id, work_site_id, cost_center")
    .eq("employee_id", hit.id)
    .order("occurred_at", { ascending: false })
    .limit(60);
  const lastRow = effectiveLast(recent ?? []);
  const last = (lastRow?.type ?? undefined) as PunchType | undefined;
  // Automatiskt utstämplad de senaste 4 timmarna: personen arbetar troligen
  // kvar. Klockan föreslår då "Ut", och trycket ersätter den automatiska raden
  // med verklig tid i stället för att bli en ny in och ut samma minut.
  const autoOut = autoCloseToCorrect(lastRow);
  const suggested: PunchType = autoOut ? "ut" : last === "in" || last === "rast_slut" ? "ut" : last === "rast_start" ? "rast_slut" : "in";
  if (mode === "lookup" && selfPunch) {
    const { data: openIn } = await db.from("time_entries").select("occurred_at").eq("employee_id", hit.id).eq("type", "in").order("occurred_at", { ascending: false }).limit(1).maybeSingle();
    return json(req, { status: "found", employee: { id: hit.id, first_name: hit.first_name }, last_type: last ?? null, last_at: lastRow?.occurred_at ?? null, punched_in_since: isOpenShift(last) ? openIn?.occurred_at ?? null : null, suggested_action: suggested, auto_closed_at: autoOut?.occurred_at ?? null, store_id: station.store_id, requires_location: selfRequiresLocation, location_optional: selfLocationOptional });
  }
  if (mode === "lookup") return json(req, { status: "found", employee: { id: hit.id, first_name: hit.first_name, pnr_masked: hit.pnr_masked ?? (pnr ? maskPnr(pnr) : null) }, last_type: last ?? null, suggested_action: suggested, auto_closed_at: autoOut?.occurred_at ?? null, expires_at: expiresAt });
  if (!PUNCH_TYPES.includes(action)) return json(req, { error: "Ogiltig åtgärd." }, 400);
  // Ett öppet pass får avslutas, men en provisorisk eller inaktiverad person
  // ska inte kunna starta ett nytt pass innan chefen godkänt registreringen.
  if (openShift && action === "in") {
    return json(req, { status: "pending_registration", message: "Registrering väntar på godkännande.", expires_at: expiresAt });
  }

  // Spärr mot dubbel instämpling: den som redan är instämplad (även på rast)
  // får ingen ny in-rad. Tryck ut först, eller be chefen rätta.
  if (action === "in" && (last === "in" || last === "rast_start")) {
    return json(req, {
      error: last === "rast_start"
        ? "Du är redan instämplad och på rast. Tryck Rast slut i stället."
        : "Du är redan instämplad. Tryck Ut när du slutar — eller säg till chefen om något blivit fel.",
      already_punched_in: true,
    }, 409);
  }
  if (action === "rast_start" && last !== "in" && last !== "rast_slut") {
    return json(req, { error: "Du måste vara instämplad för att börja rast." }, 409);
  }
  if (action === "rast_slut" && last !== "rast_start") {
    return json(req, { error: "Ingen pågående rast att avsluta." }, 409);
  }

  const workSiteId = selfPunch ? selfWorkSiteId : body.work_site_id ? String(body.work_site_id) : null;
  let workSite: WorkSite | null = null;
  // En station kopplad till en butik använder alltid butikens eget driftställe.
  // Personalen väljer aldrig driftställe vid en butiksstation.
  let storeSites: WorkSite[] = [];
  if (!selfPunch && station.store_id) {
    const { data } = await db.from("work_sites").select(WORK_SITE_COLUMNS).eq("store_id", station.store_id).eq("is_active", true).order("sort_order");
    storeSites = (data ?? []) as WorkSite[];
  }
  if (storeSites.length > 0) {
    workSite = storeSites.find((s) => s.id === workSiteId) ?? storeSites[0];
  } else if (workSiteId) {
    const { data } = await db.from("work_sites").select(WORK_SITE_COLUMNS).eq("id", workSiteId).eq("is_active", true).maybeSingle();
    workSite = (data as WorkSite | null) ?? null;
    if (!workSite) return json(req, { error: "Driftstället är inte aktivt." }, 400);
    // Arbetsplatser för enbart mobilstämpling får aldrig väljas från en stämpelklocka.
    if (!selfPunch && workSite.self_punch_store_id) return json(req, { error: "Driftstället är inte aktivt." }, 400);
  }
  // Fallback: butiken kanske inte har egna driftställen. Då gäller bolagets
  // enda driftställe. Saknas även det stämplar vi på stationens enhet — en
  // stämpling får aldrig blockeras av att kostnadsställen inte är uppsatta.
  if (!workSite && station.legal_entity_id) {
    const { data } = await db.from("work_sites").select(WORK_SITE_COLUMNS).is("store_id", null).is("self_punch_store_id", null).eq("legal_entity_id", station.legal_entity_id).eq("is_active", true).order("sort_order").limit(2);
    if ((data ?? []).length === 1) workSite = (data?.[0] as WorkSite) ?? null;
  }
  if (workSite && station.store_id && workSite.store_id && workSite.store_id !== station.store_id) {
    return json(req, { error: "Driftstället tillhör en annan butik." }, 403);
  }

  // Vissa kostnadsställen (t.ex. Administration) är begränsade till namngivna
  // personer. Saknas rader för kostnadsstället är det öppet för alla.
  if (workSite) {
    const { data: limited } = await db
      .from("work_site_employees")
      .select("employee_id")
      .eq("work_site_id", workSite.id);
    const allowed = (limited ?? []) as { employee_id: string }[];
    if (allowed.length > 0 && !allowed.some((r) => r.employee_id === hit!.id)) {
      return json(req, { error: `${workSite.name} är inte valbart för dig. Välj ditt vanliga kostnadsställe.` }, 403);
    }
  }

  const accuracy = numberOrNull(body.punch_accuracy_m);
  let distance: number | null = null;
  let geofenceOk: boolean | null = null;
  if (workSite && workSite.geofence_lat !== null && workSite.geofence_lng !== null) {
    if (latitude === null || longitude === null) {
      // Fast butiksstation i sin egen butik: stämplingen får aldrig stoppas av saknad position.
      const fixedStoreStation = !selfPunch && !!station.store_id && workSite.store_id === station.store_id &&
        !(station.profile as { multi_device?: boolean } | null)?.multi_device;
      if (!fixedStoreStation && (workSite.allow_mobile_punch || selfPunch)) return json(req, { error: "Platsåtkomst krävs för mobil stämpling." }, 403);
    } else {
      distance = distanceMetres(latitude, longitude, workSite.geofence_lat, workSite.geofence_lng);
      geofenceOk = distance <= workSite.geofence_radius_m;
      if (!geofenceOk) return json(req, { error: `Du är ${Math.round(distance)} meter från driftstället. Stämpling nekad.`, distance_m: distance }, 403);
    }
  }

  // Arbetsplats med platskontrollen avstängd (ingen position sparad) släpps igenom.
  const siteHasGeofence = !!workSite && workSite.geofence_lat !== null && workSite.geofence_lng !== null;
  if (selfPunch && siteHasGeofence && geofenceOk !== true) {
    return json(req, { error: "Arbetsplatsen saknar giltig position för mobilstämpling. Kontakta kontoret." }, 403);
  }

  // Serverns tid gäller. Enhetens tid godtas bara för offlineköade stämplingar
  // och aldrig i framtiden eller äldre än fjorton dygn.
  const serverNow = Date.now();
  let occurredAt = new Date(serverNow).toISOString();
  let timeNote: string | null = null;
  if (offlineQueued && body.occurred_at) {
    const claimed = new Date(String(body.occurred_at)).getTime();
    if (Number.isFinite(claimed) && claimed <= serverNow + MAX_FUTURE_DRIFT_MS && claimed >= serverNow - MAX_OFFLINE_AGE_MS) {
      occurredAt = new Date(claimed).toISOString();
    } else {
      timeNote = "Offlinepost med orimlig enhetstid — serverns synktid använd.";
    }
  }
  const roundedAt = action === "in" || action === "ut" ? applyRounding(occurredAt, station.profile) : occurredAt;

  // Idempotens: samma knapptryck (client_punch_id) får aldrig bli två journalrader,
  // hur många gånger offlinekön än försöker synka om.
  const clientPunchId = typeof body.client_punch_id === "string" && /^[0-9a-f-]{36}$/i.test(body.client_punch_id)
    ? body.client_punch_id
    : null;
  const duplicateResponse = (entry: unknown) => json(req, {
    status: "punched",
    duplicate: true,
    entry,
    employee: { first_name: hit!.first_name, pnr_masked: hit!.pnr_masked },
    expires_at: expiresAt,
  });
  if (clientPunchId) {
    const { data: existing } = await db
      .from("time_entries")
      .select("id, type, occurred_at, registered_at, work_site_id, cost_center, geofence_ok")
      .eq("employee_id", hit.id)
      .eq("client_punch_id", clientPunchId)
      .maybeSingle();
    if (existing) return duplicateResponse(existing);
  }

  // Dubbeltryck utan gemensamt client_punch_id: samma typ inom 90 sekunder är
  // ett och samma tryck och ska inte bli två rader i journalen. Fönstret måste
  // vara stängt även framåt — en rad med framtida tid får aldrig läsas som ett
  // dubbeltryck och blockera en verklig stämpling.
  // "Ut" efter en automatisk utstämpling blir en rättelse av den raden.
  const replaces = action === "ut" ? autoOut : null;
  if (!offlineQueued && !replaces) {
    const { data: near } = await db
      .from("time_entries")
      .select("id, type, occurred_at, registered_at, work_site_id, cost_center, geofence_ok")
      .eq("employee_id", hit.id)
      .eq("type", action)
      .lte("occurred_at", new Date(serverNow + DUPLICATE_WINDOW_MS).toISOString())
      .gte("occurred_at", new Date(serverNow - DUPLICATE_WINDOW_MS).toISOString())
      .order("occurred_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (near) return duplicateResponse(near);
  }

  const entryPayload = {
    client_punch_id: clientPunchId,
    employee_id: hit.id,
    station_id: selfPunch ? null : station.id,
    // En rättelse måste gälla samma butik och bolag som raden den ersätter.
    store_id: replaces ? (replaces.store_id as string | null) : station.store_id,
    legal_entity_id: replaces ? (replaces.legal_entity_id as string | null) : station.legal_entity_id,
    // Mobilstämpling på en arbetsplats som bara finns för mobilen bokförs som
    // butikens stämpelklocka gör: utan driftställe och kostnadsställe.
    work_site_id: replaces ? (replaces.work_site_id as string | null) : selfPunchOnlySite ? null : workSite?.id ?? null,
    cost_center: replaces ? (replaces.cost_center as string | null) : selfPunchOnlySite ? null : workSite?.posting_cost_center ?? (body.cost_center ? String(body.cost_center).slice(0, 30) : null),
    corrects_entry_id: replaces?.id ?? null,
    correction_kind: replaces ? "replace" : null,
    punch_lat: latitude,
    punch_lng: longitude,
    punch_accuracy_m: accuracy,
    distance_m: distance,
    geofence_ok: geofenceOk,
    offline_queued: offlineQueued,
    synced_at: new Date().toISOString(),
    type: action,
    occurred_at: occurredAt,
    rounded_at: roundedAt,
    registered_at: new Date().toISOString(),
    source: "clock",
    note: [selfPunch ? SELF_PUNCH_NOTE : null, body.note ? String(body.note).slice(0, 400) : null, timeNote, replaces ? `Verklig utstämpling, ersätter automatisk utstämpling kl. ${stockholmClock(replaces.occurred_at)}. Kontrollera i attestkön.` : null].filter(Boolean).join(" ") || null,
  };
  const { data: inserted, error } = await db
    .from("time_entries")
    .upsert(entryPayload, { onConflict: "employee_id,client_punch_id", ignoreDuplicates: true })
    .select("id, type, occurred_at, registered_at, work_site_id, cost_center, geofence_ok")
    .maybeSingle();
  if (error) { console.error("clock-punch insert failed", error.message); return json(req, { error: "Kunde inte spara stämplingen." }, 500); }
  if (!inserted && clientPunchId) {
    const { data: existing } = await db.from("time_entries").select("id, type, occurred_at, registered_at, work_site_id, cost_center, geofence_ok").eq("employee_id", hit.id).eq("client_punch_id", clientPunchId).maybeSingle();
    return duplicateResponse(existing);
  }
  // Vid utstämpling påminner klockan om dagens avslut för butiken: saknas
  // dagsrapport eller godkänd inventering ska personalen se det innan de går.
  let dagsavslut: Record<string, unknown> | null = null;
  if (action === "ut" && station.store_id) {
    const { data: st } = await db.rpc("dagsavslut_status", { _store_id: station.store_id, _day: null });
    if (st) {
      const s = st as {
        dagsrapport_klar?: boolean;
        inventering_klar?: boolean;
        grossistorder_klar?: boolean;
        inkop_klar?: boolean;
      };
      dagsavslut = {
        dagsrapport_klar: !!s.dagsrapport_klar,
        inventering_klar: !!s.inventering_klar,
        grossistorder_klar: s.grossistorder_klar !== false,
        inkop_klar: s.inkop_klar !== false,
      };
    }
  }
  return json(req, { status: "punched", entry: inserted, corrected_auto_out: !!replaces, employee: { first_name: hit.first_name, pnr_masked: hit.pnr_masked }, dagsavslut, expires_at: expiresAt });
});
