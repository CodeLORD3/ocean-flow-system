import { supabase } from "@/integrations/supabase/client";
import type { SiteMode } from "@/contexts/SiteContext";

/** Site mode wins over a remembered store. All reads retain the caller's RLS. */
export function labelLotScope(site: SiteMode, storeId: string | null) {
  return site === "shop" ? storeId : null;
}

export interface LabelStockMovement {
  lot_id: string | null;
  quantity_kg: number;
  quantity_pieces: number | null;
  created_at: string;
  storage_locations?: { name: string } | null;
}

export function labelLotLocations(rows: LabelStockMovement[]) {
  const locations = new Map<string, Map<string, { kg: number; pieces: number }>>();
  for (const row of rows) {
    const name = row.storage_locations?.name;
    if (!row.lot_id || !name) continue;
    const names = locations.get(row.lot_id) ?? new Map<string, { kg: number; pieces: number }>();
    const balance = names.get(name) ?? { kg: 0, pieces: 0 };
    balance.kg += Number(row.quantity_kg) || 0;
    balance.pieces += Number(row.quantity_pieces) || 0;
    names.set(name, balance);
    locations.set(row.lot_id, names);
  }
  return new Map([...locations].map(([id, names]) => [id, [...names].filter(([, balance]) => balance.kg > 0 || balance.pieces > 0).map(([name]) => name)]));
}

export function labelLotBalances(rows: LabelStockMovement[]) {
  const balances = new Map<string, { kg: number; pieces: number; received: string | null }>();
  for (const row of rows) {
    if (!row.lot_id) continue;
    const balance = balances.get(row.lot_id) ?? { kg: 0, pieces: 0, received: null };
    balance.kg += Number(row.quantity_kg) || 0;
    balance.pieces += Number(row.quantity_pieces) || 0;
    if ((row.quantity_kg > 0 || Number(row.quantity_pieces) > 0) && (!balance.received || row.created_at > balance.received)) {
      balance.received = row.created_at;
    }
    balances.set(row.lot_id, balance);
  }
  return balances;
}

export interface LabelLotRequest { q?: string; latin?: string; art?: string; skus?: string[] }

const lower = (value?: string | null) => value?.trim().toLocaleLowerCase("sv") ?? "";

/** Alla ej avslutade partier som anroparen får läsa, en sida i taget. */
async function readOpenLots(lotId?: string) {
  const lots = [];
  for (let offset = 0; ; offset += 1000) {
    let query = supabase.from("lots")
      .select("id,lot_number,quantity_kg,produced_on,catch_area,fishing_gear,fishing_gear_code,production_method,is_test,best_before,status,commercial_name,latin_name,created_at,field_sources,products(name,sku),suppliers(name)")
      .order("id").range(offset, offset + 999);
    if (lotId) query = query.eq("id", lotId);
    const { data, error } = await query;
    if (error) throw error;
    for (const lot of data ?? []) if (lot.status !== "avslutad") lots.push(lot);
    if (!data || data.length < 1000) break;
  }
  return lots;
}
type OpenLot = Awaited<ReturnType<typeof readOpenLots>>[number];

/** Urvalet per begäran: sökning, eller radens artikelnummer och samma art. */
function matchLabelLots(all: OpenLot[], request: LabelLotRequest) {
  const q = lower(request.q), latin = lower(request.latin), art = lower(request.art);
  const lots = [];
  for (const lot of all) {
    const same = Boolean((latin && lot.latin_name?.toLocaleLowerCase("sv") === latin) ||
      (art && [lot.commercial_name, lot.products?.name].some(value => value?.toLocaleLowerCase("sv").startsWith(art))));
    const fields = [lot.lot_number, lot.commercial_name, lot.products?.name, lot.products?.sku, lot.suppliers?.name];
    if (q && !fields.some(value => value?.toLocaleLowerCase("sv").includes(q))) continue;
    if (!q && request.skus?.length && !request.skus.includes(lot.products?.sku ?? "") && !same) continue;
    lots.push({ ...lot, samma_art: same });
  }
  return lots;
}

async function readLotMovements(ids: string[]) {
  const movements: LabelStockMovement[] = [];
  for (let batch = 0; batch < ids.length; batch += 200) {
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await supabase.from("stock_movements")
        .select("lot_id,quantity_kg,quantity_pieces,created_at,storage_locations!inner(name)")
        .in("lot_id", ids.slice(batch, batch + 200))
        .order("id").range(offset, offset + 999);
      if (error) throw error;
      movements.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
  }
  return movements;
}

function labelLotChoices(lots: ReturnType<typeof matchLabelLots>, movements: LabelStockMovement[], request: LabelLotRequest) {
  const balances = labelLotBalances(movements);
  const locations = labelLotLocations(movements);
  const now = Date.now();
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm" }).format(now);
  const choices = [];
  for (const lot of lots) {
    const balance = balances.get(lot.id);
    if (!balance) continue;
    const recent = balance.received && Date.parse(balance.received) >= now - 14 * 86400000;
    if (!(balance.kg > 0 || balance.pieces > 0 || (recent && (!lot.best_before || lot.best_before >= today)))) continue;
    choices.push({ ...lot, product_name: lot.products?.name ?? null, sku: lot.products?.sku ?? null,
      supplier_name: lot.suppliers?.name ?? null, saldo_kg: Math.round(balance.kg * 10) / 10,
      senast_mottagen: balance.received, lager: locations.get(lot.id) ?? [] });
  }
  return choices.sort((a, b) => Number(request.skus?.includes(b.sku ?? "")) - Number(request.skus?.includes(a.sku ?? "")) || Number(b.samma_art) - Number(a.samma_art) ||
    (b.senast_mottagen ?? "").localeCompare(a.senast_mottagen ?? "") || a.lot_number.localeCompare(b.lot_number)).slice(0, 60);
}

export async function readWholesaleLabelLots(request: LabelLotRequest, lotId?: string) {
  const lots = matchLabelLots(await readOpenLots(lotId), request);
  return labelLotChoices(lots, await readLotMovements(lots.map(lot => lot.id)), request);
}

/**
 * Senast skapade partiet för radens artikelnummer eller alias, annars av samma art (latin_name).
 * Oavsett saldo. Avslutade partier är redan bortvalda och testregistreringar tas inte med.
 */
export function latestCreatedLabelLot<T extends { id: string; created_at?: string | null; is_test?: boolean | null; latin_name?: string | null;
  products?: { sku: string | null } | null }>(all: T[], request: LabelLotRequest): T | null {
  const latest = (lots: T[]) => lots.slice().sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? "") || a.id.localeCompare(b.id))[0] ?? null;
  const real = all.filter(lot => !lot.is_test);
  const own = request.skus?.length ? real.filter(lot => request.skus!.includes(lot.products?.sku ?? "")) : [];
  if (own.length) return latest(own);
  const latin = lower(request.latin);
  return latin ? latest(real.filter(lot => lower(lot.latin_name) === latin)) : null;
}

/** Alla ej avslutade partier som anroparen får läsa. Används för regeln "senast skapat". */
export const readOpenLabelLots = () => readOpenLots();

/** Hela ordern: partier och lagerrörelser läses en gång och delas sedan upp per rad. */
export async function readWholesaleLabelLotsForRows(requests: LabelLotRequest[], open?: OpenLot[]) {
  if (!requests.length) return [];
  const all = open ?? await readOpenLots();
  const perRow = requests.map(request => matchLabelLots(all, request));
  const movements = await readLotMovements([...new Set(perRow.flat().map(lot => lot.id))]);
  return perRow.map((lots, index) => {
    const ids = new Set(lots.map(lot => lot.id));
    return labelLotChoices(lots, movements.filter(row => row.lot_id && ids.has(row.lot_id)), requests[index]);
  });
}
