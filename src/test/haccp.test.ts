import { describe, expect, it } from "vitest";
import { haccpBlocked, haccpCommentRequired, haccpRemaining, haccpStockholmIso, type HaccpDay, type HaccpSection } from "@/lib/haccp";
const section = (status: HaccpSection["auto_status"], reviewed = false): HaccpSection => ({ nyckel: "temperatur", rubrik: "Temperatur", auto_status: status, auto_rader: [], reviewed, reviewed_at: null, reviewed_by_name: null, comment: null });
describe("HACCP dagsrapportspärr", () => {
  it("stoppar en butik med krav och osignerad dag", () => expect(haccpBlocked({ required: true, signed: false, klar: false })).toBe(true));
  it("stoppar inte butik utan krav", () => expect(haccpBlocked({ required: false, signed: false, klar: true })).toBe(false));
  it("stoppar inte sparande när statusanropet misslyckas", () => expect(haccpBlocked(null)).toBe(false));
  it("släpper igenom signerad dag", () => expect(haccpBlocked({ required: true, signed: true, klar: true })).toBe(false));
});
describe("Manuell genomgång", () => {
  it("kräver kommentar när underlag saknas", () => expect(haccpCommentRequired(section("saknas"))).toBe(true));
  it("kräver kommentar vid avvikelse", () => expect(haccpCommentRequired(section("avvikelse"))).toBe(true));
  it("automatiskt OK räknas inte som manuellt genomgånget", () => expect(haccpRemaining({ sections: [section("ok")] } as HaccpDay)).toHaveLength(1));
  it("alla nio måste gås igenom även utan registreringar", () => expect(haccpRemaining({ sections: Array.from({ length: 9 }, () => section("inget_idag")) } as HaccpDay)).toHaveLength(9));
});
describe("Svenska registreringstider", () => {
  it("08:00 svensk vintertid sparas som 07:00 UTC", () => expect(haccpStockholmIso("2026-11-30T08:00")).toBe("2026-11-30T07:00:00.000Z"));
  it("08:00 svensk sommartid sparas som 06:00 UTC", () => expect(haccpStockholmIso("2026-07-01T08:00")).toBe("2026-07-01T06:00:00.000Z"));
});