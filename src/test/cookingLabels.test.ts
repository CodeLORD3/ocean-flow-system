import { describe, it, expect, vi, beforeEach } from "vitest";

const inserted: any[] = [];
vi.mock("@/integrations/supabase/client", () => {
  const chain = (table: string) => {
    const q: any = {
      select: () => q, eq: () => q,
      maybeSingle: async () => (q._insert ? { data: { id: "new-lot" }, error: null } : { data: { lot_number: "IL-1", best_before: null }, error: null }),
      insert: (row: any) => { inserted.push({ table, row }); q._insert = true; return q; },
    };
    return q;
  };
  return { supabase: { from: (t: string) => chain(t) } };
});

import { createOutputLot } from "@/lib/lotTransformation";
import { printCookedLotLabels } from "@/lib/cookingLabels";

beforeEach(() => { inserted.length = 0; });
const lotRow = () => inserted.find((i) => i.table === "lots")!.row;

describe("kokta partier", () => {
  it("får produced_on när kokningen skickar det", async () => {
    await createOutputLot("src", { productId: "p", quantityKg: 10, lotCode: "KOKT", producedOn: "2026-11-30" }, "order", 1);
    expect(lotRow().produced_on).toBe("2026-11-30");
  });
  it("övriga anropare utan producedOn får inget produced_on", async () => {
    await createOutputLot("src", { productId: "p", quantityKg: 10, detailForm: "rygg" }, "order", 1);
    expect("produced_on" in lotRow()).toBe(false);
  });
});

describe("etikett efter kokning", () => {
  it("skriver ut en etikett per kokt parti med kokt vikt och ett exemplar", async () => {
    const print = vi.fn().mockResolvedValue(undefined);
    await printCookedLotLabels([{ lotId: "a", weightKg: 12.345 }, { lotId: "b", weightKg: 7.6 }], print);
    expect(print).toHaveBeenCalledWith([
      { lotId: "a", weightKg: 12.3, copies: 1 },
      { lotId: "b", weightKg: 7.6, copies: 1 },
    ]);
  });
  it("utskriftsfel kastas vidare så att formuläret kan visa Försök igen", async () => {
    const print = vi.fn().mockRejectedValue(new Error("skrivare saknas"));
    await expect(printCookedLotLabels([{ lotId: "a", weightKg: 1 }], print)).rejects.toThrow("skrivare saknas");
  });
});
