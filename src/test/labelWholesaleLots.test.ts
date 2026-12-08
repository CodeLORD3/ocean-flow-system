import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { labelLotBalances, labelLotScope } from "@/lib/labelWholesaleLots";

describe("Grossistens etikettpartier", () => {
  it("grossistvyn kräver ingen butik och ignorerar en tidigare vald butik", () => {
    expect(labelLotScope("wholesale", null)).toBeNull();
    expect(labelLotScope("wholesale", "saro")).toBeNull();
  });
  it("behåller butikens avgränsning i butiksvyn", () => {
    expect(labelLotScope("shop", "saro")).toBe("saro");
  });
  it("räknar lagret endast från rörelser och senaste positiva mottagning", () => {
    const balances = labelLotBalances([
      { lot_id: "torsk", quantity_kg: 12.5, quantity_pieces: null, created_at: "2026-12-07T09:00:00Z" },
      { lot_id: "torsk", quantity_kg: -2, quantity_pieces: null, created_at: "2026-12-08T09:00:00Z" },
    ]);
    expect(balances.get("torsk")).toEqual({ kg: 10.5, pieces: 0, received: "2026-12-07T09:00:00Z" });
  });
});