import { describe, expect, it } from "vitest";
import { iceTestOverdue, parseTemp, weekStart } from "@/lib/haccpWeek";

describe("isvattentest förfaller efter en månad", () => {
  it("test för exakt en månad sedan är aktuellt", () => expect(iceTestOverdue("2026-11-03", "2026-12-03")).toBe(false));
  it("test äldre än en månad är förfallet", () => expect(iceTestOverdue("2026-11-02", "2026-12-03")).toBe(true));
  it("saknat test är förfallet", () => expect(iceTestOverdue(null, "2026-12-03")).toBe(true));
});
describe("veckan börjar på måndag", () => {
  it("lördag 5 december hör till veckan från 30 november", () => expect(weekStart("2026-12-05")).toBe("2026-11-30"));
  it("söndag hör till samma vecka", () => expect(weekStart("2026-12-06")).toBe("2026-11-30"));
});
describe("temperatur tolkas med komma", () => {
  it("komma och minus", () => expect(parseTemp("−18,5")).toBe(-18.5));
  it("tomt ger null", () => expect(parseTemp(" ")).toBeNull());
});
