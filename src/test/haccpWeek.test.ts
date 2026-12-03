import { describe, expect, it } from "vitest";
import { iceTestOverdue, parseTemp, weekStart } from "@/lib/haccpWeek";

describe("isvattentest förfaller efter en månad", () => {
  it("test för exakt en månad sedan är aktuellt", () => expect(iceTestOverdue("2026-11-03", "2026-12-03")).toBe(false));
  it("test äldre än en månad är förfallet", () => expect(iceTestOverdue("2026-11-02", "2026-12-03")).toBe(true));
  it("saknat test är förfallet", () => expect(iceTestOverdue(null, "2026-12-03")).toBe(true));
  it("28 februari till 28 mars är en månad", () => expect(iceTestOverdue("2026-02-28", "2026-03-28")).toBe(false));
  it("28 februari till 29 mars är mer än en månad", () => expect(iceTestOverdue("2026-02-28", "2026-03-29")).toBe(true));
  it("31 januari till sista februari är en månad", () => expect(iceTestOverdue("2026-01-31", "2026-02-28")).toBe(false));
});
describe("veckan börjar på måndag", () => {
  it("lördag 5 december hör till veckan från 30 november", () => expect(weekStart("2026-12-05")).toBe("2026-11-30"));
  it("söndag hör till samma vecka", () => expect(weekStart("2026-12-06")).toBe("2026-11-30"));
});
describe("temperatur tolkas med komma", () => {
  it("komma och minus", () => expect(parseTemp("−18,5")).toBe(-18.5));
  it("tomt ger null", () => expect(parseTemp(" ")).toBeNull());
});
