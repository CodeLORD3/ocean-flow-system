import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { lotHoldMessage, LOT_HOLD_HINT } from "@/lib/lotHold";

describe("spärrmeddelanden", () => {
  it("spärrat parti förklaras med hur spärren hävs", () => {
    const m = lotHoldMessage({ message: "Parti IL-1 är spärrat av öppen HACCP-avvikelse: Kokning under 75 °C." });
    expect(m).toContain("Parti IL-1");
    expect(m).toContain(LOT_HOLD_HINT);
  });
  it("plockning med för lite ospärrat lager visar kg med kommatecken", () => {
    expect(lotHoldMessage({ message: "Plockningen kräver ett HACCP-spärrat parti. Endast 2.5 kg ospärrat lager finns." })).toMatch(/^Det finns bara 2,5 kg ospärrat lager/);
  });
  it("andra fel lämnas orörda", () => {
    expect(lotHoldMessage({ message: "Annat fel" })).toBe("Annat fel");
  });
});
