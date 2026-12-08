import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ calls: [] as unknown[][], movements: [] as unknown[], lots: [] as unknown[], error: null as unknown }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from(table: string) {
  const chain: Record<string, unknown> = {};
  for (const method of ["select", "in", "not", "order", "range", "eq"]) {
    chain[method] = (...args: unknown[]) => { state.calls.push([table, method, ...args]); return chain; };
  }
  chain.then = (resolve: (value: unknown) => unknown) => resolve({ data: table === "lots" ? state.lots : state.movements, error: state.error });
  return chain;
} } }));
import { readWholesaleLabelLots } from "@/lib/labelWholesaleLots";

describe("Läsning av grossistpartier för etiketter", () => {
  beforeEach(() => {
    state.calls = []; state.error = null;
    state.movements = [{ lot_id: "torsk", quantity_kg: 10.5, quantity_pieces: null, created_at: "2026-12-08T09:00:00Z" }];
    state.lots = [{ id: "torsk", lot_number: "IL-123", status: "aktiv", best_before: null, quantity_kg: 12.5,
      commercial_name: "Torsk", latin_name: "Gadus morhua", products: { name: "Torskrygg", sku: "TORSK" }, suppliers: { name: "Leverantör" } }];
  });
  it("söker och väljer grossistpartiet utan butiks-RPC", async () => {
    const rows = await readWholesaleLabelLots({ q: "torskrygg", latin: "Gadus morhua" });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: "torsk", saldo_kg: 10.5, samma_art: true });
    expect(state.calls).toContainEqual(["stock_movements", "in", "lot_id", ["torsk"]]);
    const picked = await readWholesaleLabelLots({}, "torsk");
    expect(picked[0]?.lot_number).toBe("IL-123");
    expect(state.calls).toContainEqual(["lots", "eq", "id", "torsk"]);
  });
  it("kan välja ett parti som bara är inlevererat i butikslager", async () => {
    state.movements = [{ lot_id: "torsk", quantity_kg: 4, quantity_pieces: null, created_at: "2026-12-08T09:00:00Z",
      storage_locations: { name: "Särö butikslager", location_type: "butik" } }];
    const picked = await readWholesaleLabelLots({}, "torsk");
    expect(picked[0]).toMatchObject({ id: "torsk", saldo_kg: 4, lager: ["Särö butikslager"] });
    expect(state.calls.some(call => call[0] === "stock_movements" && call.includes("storage_locations.location_type"))).toBe(false);
  });
  it("tar inte med ett parti utan rörelser i tillåtet lager", async () => {
    state.movements = [];
    expect(await readWholesaleLabelLots({})).toEqual([]);
  });
  it("vidarebefordrar behörighetsfel utan annan läsväg", async () => {
    state.error = new Error("permission denied");
    await expect(readWholesaleLabelLots({})).rejects.toThrow("permission denied");
  });
  it("visar artikelns egna partier före andra partier även utan artnamn", async () => {
    state.movements.push({ lot_id: "annan", quantity_kg: 4, created_at: "2026-12-08T10:00:00Z" });
    state.lots.push({ id: "annan", lot_number: "IL-124", status: "aktiv", products: { name: "Lax", sku: "LAX" } });
    const rows = await readWholesaleLabelLots({ skus: ["TORSK"] });
    expect(rows.map(row => row.id)).toEqual(["torsk"]);
    expect(state.calls).toContainEqual(["stock_movements", "in", "lot_id", ["torsk"]]);
  });
});