import { describe, expect, it } from "vitest";
import { eligibleSelfPunchSites, isSelfPunchOnlySite, pickSelfPunchSite, selfPunchLocationPolicy, todayShiftStoreOrder } from "../../supabase/functions/_shared/selfPunchSite";

const eriksberg = { id: "e", name: "Fiskskaldjur Eriksberg", store_id: "s-eri", sort_order: 0 };
const produktionen = { id: "p", name: "Produktionen", store_id: "s-prod", sort_order: 0 };
const admin = { id: "a", name: "Admin", store_id: "s-adm", sort_order: 0 };
const none = { shiftStoreOrder: [] as string[], homeStoreId: null as string | null, adminOnly: new Set<string>() };

describe("val av arbetsplats vid mobilstämpling", () => {
  it("dagens pass i Produktionen går före annan arbetsplats med samma sort_order", () => {
    for (const sites of [[eriksberg, produktionen, admin], [admin, produktionen, eriksberg]]) {
      expect(pickSelfPunchSite(sites, { ...none, shiftStoreOrder: ["s-prod"] })?.id).toBe("p");
    }
  });

  it("passet går före egen butik och före administratörsrätt", () => {
    const got = pickSelfPunchSite([admin, produktionen], { shiftStoreOrder: ["s-prod"], homeStoreId: "s-adm", adminOnly: new Set(["s-prod"]) });
    expect(got?.id).toBe("p");
  });

  it("utan pass idag gäller egen butik, sedan sort_order och namn, oberoende av radordning", () => {
    expect(pickSelfPunchSite([eriksberg, produktionen], { ...none, homeStoreId: "s-prod" })?.id).toBe("p");
    expect(pickSelfPunchSite([produktionen, eriksberg], none)?.id).toBe("e");
    expect(pickSelfPunchSite([eriksberg, produktionen], none)?.id).toBe("e");
  });

  it("arbetsplats öppnad bara via administratörsrätt väljs sist", () => {
    expect(pickSelfPunchSite([admin, produktionen], { ...none, adminOnly: new Set(["s-adm"]) })?.id).toBe("p");
  });

  it("pass i butik utan mobilstämpling faller tillbaka på övriga regler", () => {
    expect(pickSelfPunchSite([eriksberg], { ...none, shiftStoreOrder: ["s-amhult"] })?.id).toBe("e");
    expect(pickSelfPunchSite([], none)).toBeNull();
  });

  it("flera pass samma dag: det som ligger närmast i tid gäller", () => {
    const shifts = [
      { store_id: "s-eri", start_time: "07:00:00", end_time: "11:00:00" },
      { store_id: "s-prod", start_time: "12:00:00", end_time: "16:00:00" },
    ];
    expect(todayShiftStoreOrder(shifts, 6 * 60 + 50)).toEqual(["s-eri", "s-prod"]);
    expect(todayShiftStoreOrder(shifts, 11 * 60 + 50)).toEqual(["s-prod", "s-eri"]);
    expect(todayShiftStoreOrder(shifts, 16 * 60 + 5)).toEqual(["s-prod", "s-eri"]);
  });
});

describe("mobilstämpling bara för listad personal (listed_only)", () => {
  const MEJA = "staff-meja";
  const KOLLEGA = "staff-kollega";
  const amhultMobil = {
    id: "am", name: "Fiskskaldjur Amhult (mobil)", store_id: null, self_punch_store_id: "s-amh", sort_order: 0,
    mobile_self_punch_mode: "listed_only", mobile_self_punch_staff_ids: [MEJA],
  };
  const prod = { id: "p", name: "Produktionen", store_id: "s-prod", sort_order: 0, mobile_self_punch_mode: "open", mobile_self_punch_staff_ids: [] as string[] };
  const eri = { id: "e", name: "Fiskskaldjur Eriksberg", store_id: "s-eri", sort_order: 0, mobile_self_punch_mode: "open", mobile_self_punch_staff_ids: ["staff-annan"] };
  const all = [eri, prod, amhultMobil];
  const pick = (staffId: string, storeIds: string[], shiftStores: string[], home: string | null) =>
    pickSelfPunchSite(eligibleSelfPunchSites(all, { staffId, storeIds: new Set(storeIds) }), {
      shiftStoreOrder: shiftStores, homeStoreId: home, adminOnly: new Set<string>(),
    });

  it("Meja får Amhult när passet är i Amhult och Produktionen när passet är där", () => {
    expect(pick(MEJA, ["s-amh", "s-prod"], ["s-amh"], "s-amh")?.id).toBe("am");
    expect(pick(MEJA, ["s-amh", "s-prod"], ["s-prod"], "s-amh")?.id).toBe("p");
  });

  it("Meja får aldrig Eriksberg när hon inte står på Eriksbergs lista", () => {
    const got = eligibleSelfPunchSites(all, { staffId: MEJA, storeIds: new Set(["s-amh", "s-prod"]) }).map((s) => s.id);
    expect(got.sort()).toEqual(["am", "p"]);
  });

  it("annan Amhult-personal får inte mobilstämpling i Amhult, inte ens med pass, egen butik eller administratörsrätt", () => {
    expect(pick(KOLLEGA, ["s-amh"], ["s-amh"], "s-amh")).toBeNull();
    // Administratör: alla öppna butiker ligger i storeIds, men listed_only släpper inte in.
    const admin = eligibleSelfPunchSites(all, { staffId: KOLLEGA, storeIds: new Set(["s-amh", "s-prod", "s-eri"]) }).map((s) => s.id);
    expect(admin).not.toContain("am");
  });

  it("öppna arbetsplatser fungerar som förut: butikskoppling eller listad personal räcker", () => {
    expect(eligibleSelfPunchSites([eri, prod], { staffId: KOLLEGA, storeIds: new Set(["s-prod"]) }).map((s) => s.id)).toEqual(["p"]);
    expect(eligibleSelfPunchSites([eri, prod], { staffId: "staff-annan", storeIds: new Set<string>() }).map((s) => s.id)).toEqual(["e"]);
    // Saknat läge (äldre rad) räknas som öppet.
    expect(eligibleSelfPunchSites([{ id: "x", store_id: "s-x" }], { staffId: KOLLEGA, storeIds: new Set(["s-x"]) })).toHaveLength(1);
  });

  it("arbetsplats för enbart mobilstämpling räknas till butiken men är inte butikens driftställe", () => {
    const [got] = eligibleSelfPunchSites([amhultMobil], { staffId: MEJA, storeIds: new Set<string>() });
    expect(got.store_id).toBe("s-amh");
    expect(isSelfPunchOnlySite(amhultMobil)).toBe(true);
    expect(isSelfPunchOnlySite(prod)).toBe(false);
  });
});


describe("utan publicerat pass: position och platsfri reserv", () => {
  const amhult = { id: "amh", store_id: "amhult", geofence_lat: 57.7087438, geofence_lng: 11.7754653, geofence_radius_m: 150 };
  const prod = { id: "prod", store_id: "produktion", geofence_lat: null, geofence_lng: null };
  const opts = { ...none, homeStoreId: "amhult" };
  const sites = [amhult, prod];
  it("Meja utan pass inom Amhults 150 m väljer Amhult", () => {
    expect(pickSelfPunchSite(sites, { ...opts, position: { lat: 57.7087438, lng: 11.7754653 } })?.id).toBe("amh");
  });
  it("Meja utan pass långt från Amhult väljer Produktionen", () => {
    expect(pickSelfPunchSite(sites, { ...opts, position: { lat: 57.72, lng: 11.96 } })?.id).toBe("prod");
  });
  it("utan position väljs arbetsplats utan platskontroll", () => {
    expect(pickSelfPunchSite(sites, opts)?.id).toBe("prod");
  });
  it("närmast väljs när position är inom flera radier, även före egen butik", () => {
    const farther = { ...amhult, id: "far", geofence_lat: 57.709 };
    expect(pickSelfPunchSite([farther, { ...amhult, id: "near", store_id: "annan" }], { ...opts, position: { lat: 57.7087438, lng: 11.7754653 } })?.id).toBe("near");
  });
  it("ingen plats passar: punch nekas men lookup finns för att begära position", () => {
    expect(pickSelfPunchSite([amhult], opts)).toBeNull();
    expect(pickSelfPunchSite([amhult], { ...opts, position: { lat: 57.72, lng: 11.96 } })).toBeNull();
    expect(pickSelfPunchSite([amhult], { ...opts, lookup: true })?.id).toBe("amh");
  });
  it("dag med pass är oförändrad även med position vid den andra arbetsplatsen", () => {
    expect(pickSelfPunchSite(sites, { ...opts, shiftStoreOrder: ["produktion"], position: { lat: 57.7087438, lng: 11.7754653 } })?.id).toBe("prod");
    expect(pickSelfPunchSite(sites, { ...opts, shiftStoreOrder: ["amhult"], position: { lat: 57.72, lng: 11.96 } })?.id).toBe("amh");
  });
  it("lookup begär position om någon giltig arbetsplats har platskontroll", () => {
    const selected = pickSelfPunchSite(sites, { ...opts, lookup: true })!;
    expect(selfPunchLocationPolicy(sites, [], selected)).toEqual({ requiresLocation: true, locationOptional: true });
    expect(selfPunchLocationPolicy([amhult], [], amhult)).toEqual({ requiresLocation: true, locationOptional: false });
    expect(selfPunchLocationPolicy([prod], [], prod)).toEqual({ requiresLocation: false, locationOptional: true });
  });
  it("passdagens platskrav avgörs bara av passets arbetsplats", () => {
    expect(selfPunchLocationPolicy(sites, ["produktion"], prod)).toEqual({ requiresLocation: false, locationOptional: false });
    expect(selfPunchLocationPolicy(sites, ["amhult"], amhult)).toEqual({ requiresLocation: true, locationOptional: false });
  });
});
