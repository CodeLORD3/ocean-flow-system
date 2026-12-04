import { describe, it, expect } from "vitest";
import { previewCorrection } from "@/lib/stampCorrection";
const e = (id: string, type: any, at: string) => ({ id, type, occurred_at: at, employee_id: "p", corrects_entry_id: null, correction_kind: null, source: "clock", registered_at: at } as any);
const day = [e("a", "in", "2026-12-01T08:00:00Z"), e("b", "rast_start", "2026-12-01T11:00:00Z"), e("c", "rast_slut", "2026-12-01T11:30:00Z"), e("d", "ut", "2026-12-01T17:00:00Z")];
describe("ändra stämpling", () => {
  it("tidigare utstämpling ger kortare arbetad tid", () => {
    const r = previewCorrection(day, { d: "2026-12-01T16:00:00Z" });
    expect(r.ok && r.workSeconds).toBe(7.5 * 3600);
  });
  it("ut före in stoppas", () => { expect(previewCorrection(day, { d: "2026-12-01T07:00:00Z" }).ok).toBe(false); });
  it("rast utanför passet stoppas", () => { expect(previewCorrection(day, { c: "2026-12-01T18:00:00Z" }).ok).toBe(false); });
});
