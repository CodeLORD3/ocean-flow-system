import { describe, expect, it } from "vitest";
import { buildClockOutRows, defaultBreak, defaultOutTime } from "@/lib/forgottenClockOut";

const inAt = "2026-12-01T07:00:00.000Z"; // 08:00 svensk tid

describe("glömd utstämpling", () => {
  it("förvalt slut på passet för en passerad dag", () => {
    expect(defaultOutTime(inAt, "17:00:00", new Date("2026-12-04T08:00:00Z"))).toBe("2026-12-01T17:00");
  });
  it("förvalt nu när instämplingen var i dag", () => {
    expect(defaultOutTime("2026-12-04T07:00:00Z", "17:00:00", new Date("2026-12-04T10:30:00Z"))).toBe("2026-12-04T11:30");
  });
  it("rast 0 min under 5 h, annars 30 min mitt i passet", () => {
    expect(defaultBreak(inAt, "2026-12-01T12:30").minutes).toBe(0);
    expect(defaultBreak(inAt, "2026-12-01T17:00")).toEqual({ minutes: 30, start: "2026-12-01T12:15" });
  });
  it("får inte vara före instämplingen", () => {
    expect(() => buildClockOutRows({ inAt, openBreakStart: null, outLocal: "2026-12-01T07:59", breakMinutes: 0, breakStartLocal: "" })).toThrow();
  });
  it("skapar rast och utstämpling", () => {
    const rows = buildClockOutRows({ inAt, openBreakStart: null, outLocal: "2026-12-01T17:00", breakMinutes: 30, breakStartLocal: "2026-12-01T12:15" });
    expect(rows.map((r) => r.type)).toEqual(["rast_start", "rast_slut", "ut"]);
    expect(rows[1].occurred_at).toBe("2026-12-01T11:45:00.000Z");
  });
  it("avslutar pågående rast i stället för att lägga en ny", () => {
    const rows = buildClockOutRows({ inAt, openBreakStart: "2026-12-01T11:00:00Z", outLocal: "2026-12-01T17:00", breakMinutes: 30, breakStartLocal: "x", breakEndLocal: "2026-12-01T12:30" });
    expect(rows.map((r) => r.type)).toEqual(["rast_slut", "ut"]);
  });
});
