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
import { cookedLabelsPath, lotIdsFromParam } from "@/lib/foodLabelLot";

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
  const a = "00000000-0000-4000-8000-00000000000a", b = "00000000-0000-4000-8000-00000000000b";
  it("öppnar sidan Etiketter med de kokta partierna i tur och ordning", () => {
    expect(cookedLabelsPath([a, b])).toBe(`/etiketter?partier=${a},${b}`);
    expect(lotIdsFromParam(`${a},${b}`)).toEqual([a, b]);
  });
  it("utan kokta partier öppnas manuellt läge, och skräp i adressen ignoreras", () => {
    expect(cookedLabelsPath([])).toBe("/etiketter");
    expect(lotIdsFromParam("x,'or 1=1")).toEqual([]);
  });
});
