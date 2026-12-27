import { describe, expect, it } from "vitest";
import { pickSelfPunchSite, todayShiftStoreOrder } from "../../supabase/functions/_shared/selfPunchSite";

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
