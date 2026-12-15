import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { stockholmDate } from "@/lib/purchaseReportsText";
import { currentStaffId } from "@/lib/stockLedger";

/** Uppgifterna som etiketten behöver från ett parti. */
export const TEMPORARY_LOT_COLUMNS = "id, lot_number, product_id, quantity_kg, produced_on, catch_area, fishing_gear, fishing_gear_code, production_method, is_test, status, field_sources";

export interface TemporaryLotRow {
  id: string; lot_number: string; product_id: string | null; quantity_kg: number | null; produced_on: string | null;
  catch_area: string | null; fishing_gear: string | null; fishing_gear_code: string | null; production_method: string | null;
  is_test?: boolean | null; status?: string | null; field_sources?: Json | null;
}
export interface TemporaryLotProduct { id: string; sku: string | null; name: string | null; latin_name: string | null }
export interface TemporaryLotInput { sku: string; rad_id: string; order_id: string; kg: number }
export interface TemporaryLotStore {
  /** Befintligt tillfälligt parti för orderraden, eller null. */
  find(orderLineId: string): Promise<TemporaryLotRow | null>;
  product(sku: string): Promise<TemporaryLotProduct | null>;
  insert(row: Record<string, Json>): Promise<TemporaryLotRow>;
  productById(id: string): Promise<TemporaryLotProduct | null>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function temporaryLotInput(value: Record<string, unknown>): TemporaryLotInput {
  const { sku, rad_id, order_id } = value;
  const kg = Number(value.kg);
  if (typeof sku !== "string" || !sku.trim() || sku.length > 80) throw new Error("Orderraden saknar artikelnummer");
  if (typeof rad_id !== "string" || !UUID.test(rad_id) || typeof order_id !== "string" || !UUID.test(order_id)) throw new Error("Ogiltig orderrad");
  // Kilo anges med högst en decimal. Okänd vikt blir 0.
  return { sku: sku.trim(), rad_id: rad_id.toLowerCase(), order_id: order_id.toLowerCase(),
    kg: Number.isFinite(kg) && kg > 0 && kg <= 100000 ? Math.round(kg * 10) / 10 : 0 };
}

/**
 * Tillfälligt officiellt parti för en orderrad som saknar parti. Ett per orderrad: finns det redan återanvänds det.
 * Bolag och partinummer sätts som vid inleverans: legal_entity_id lämnas tomt och databasens standardvärde ger numret (IL-FSAB-…).
 * Inga lagerrörelser skapas.
 */
export async function ensureTemporaryLot(store: TemporaryLotStore, value: Record<string, unknown>, today = stockholmDate(new Date())) {
  const input = temporaryLotInput(value);
  const existing = await store.find(input.rad_id);
  if (existing) {
    return { lot: existing, product: existing.product_id ? await store.productById(existing.product_id) : null, created: false };
  }
  const product = await store.product(input.sku);
  if (!product) throw new Error(`Produkten ${input.sku} finns inte i produktregistret.`);
  const lot = await store.insert({
    product_id: product.id,
    latin_name: product.latin_name || null,
    commercial_name: product.name || null,
    quantity_kg: input.kg,
    status: "aktiv",
    produced_on: today,
    production_method: null, catch_area: null, fishing_gear: null,
    field_sources: { tillfalligt: true, kalla: "etiketter hela ordern", order_id: input.order_id, order_rad_id: input.rad_id },
  });
  return { lot, product, created: true };
}

/** Vanliga klienten: läsning och insättning prövas av lots-reglerna för den inloggade. */
export const temporaryLotStore: TemporaryLotStore = {
  async find(orderLineId) {
    const { data, error } = await supabase.from("lots").select(TEMPORARY_LOT_COLUMNS)
      .eq("field_sources->>tillfalligt", "true").eq("field_sources->>order_rad_id", orderLineId)
      .neq("status", "avslutad").order("created_at").order("id").limit(1);
    if (error) throw error;
    return (data?.[0] as TemporaryLotRow | undefined) ?? null;
  },
  async product(sku) {
    const { data, error } = await supabase.from("products").select("id, sku, name, latin_name").eq("sku", sku).order("id").limit(1);
    if (error) throw error;
    return data?.[0] ?? null;
  },
  async productById(id) {
    const { data, error } = await supabase.from("products").select("id, sku, name, latin_name").eq("id", id).maybeSingle();
    if (error) throw error;
    return data ?? null;
  },
  async insert(row) {
    const { data, error } = await supabase.from("lots").insert({ ...row, created_by: await currentStaffId() } as never)
      .select(TEMPORARY_LOT_COLUMNS).single();
    if (error) throw error;
    return data as TemporaryLotRow;
  },
};

export const isTemporaryLot = (fieldSources: unknown) =>
  typeof fieldSources === "object" && fieldSources !== null && (fieldSources as Record<string, unknown>).tillfalligt === true;

export interface TemporaryLotToComplete { id: string; lot_number: string; created_at: string; catch_area: string | null;
  fishing_gear: string | null; production_method: string | null; status: string; commercial_name: string | null; products: { name: string | null } | null }

/** Tillfälliga partier där område, redskap eller produktionsmetod ännu saknas. */
export const temporaryLotsToComplete = (lots: TemporaryLotToComplete[]) => lots
  .filter(lot => lot.status !== "avslutad" && [lot.catch_area, lot.fishing_gear, lot.production_method].some(value => !value?.trim()))
  .sort((a, b) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id));

export async function readTemporaryLotsToComplete() {
  const lots: TemporaryLotToComplete[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.from("lots")
      .select("id, lot_number, created_at, catch_area, fishing_gear, production_method, status, commercial_name, products(name)")
      .eq("field_sources->>tillfalligt", "true").order("id").range(offset, offset + 999);
    if (error) throw error;
    lots.push(...((data ?? []) as TemporaryLotToComplete[]));
    if (!data || data.length < 1000) return temporaryLotsToComplete(lots);
  }
}
