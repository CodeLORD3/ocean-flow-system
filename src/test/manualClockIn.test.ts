import { describe, it, expect } from "vitest";
import { buildManualRows, defaultBreakMinutes } from "@/lib/manualClockIn";
const iso = (l: string) => new Date(`${l}:00Z`).toISOString();
describe("lägg till stämpling", () => {
  it("rastregel: under 5 h 0 min, annars 30", () => { expect(defaultBreakMinutes("09:00", "13:59")).toBe(0); expect(defaultBreakMinutes("09:00", "14:00")).toBe(30); });
  it("rast mitt i passet och arbetad tid", () => {
    const r = buildManualRows("2026-12-04", "09:00", "18:00", 30, iso);
    expect(r.ok && r.rows.map((x) => x.type)).toEqual(["in", "rast_start", "rast_slut", "ut"]);
    expect(r.ok && r.workSeconds).toBe(8.5 * 3600);
  });
  it("utan utstämpling blir bara in", () => { const r = buildManualRows("2026-12-04", "09:00", "", 30, iso); expect(r.ok && r.rows.length).toBe(1); });
  it("ut före in stoppas", () => { expect(buildManualRows("2026-12-04", "10:00", "09:00", 0, iso).ok).toBe(false); });
});
