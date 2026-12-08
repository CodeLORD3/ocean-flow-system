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

export async function readWholesaleLabelLots(request: { q?: string; latin?: string; art?: string }, lotId?: string) {
  const movements: LabelStockMovement[] = [];
  for (let offset = 0; ; offset += 1000) {
    let query = supabase.from("stock_movements")
      .select("lot_id,quantity_kg,quantity_pieces,created_at,storage_locations!inner(name)")
      .not("lot_id", "is", null).order("id").range(offset, offset + 999);
    if (lotId) query = query.eq("lot_id", lotId);
    const { data, error } = await query;
    if (error) throw error;
    movements.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const balances = labelLotBalances(movements);
  const locations = labelLotLocations(movements);
  const ids = [...balances.keys()];
  const choices = [];
  const q = request.q?.trim().toLocaleLowerCase("sv") ?? "";
  const latin = request.latin?.trim().toLocaleLowerCase("sv") ?? "";
  const art = request.art?.trim().toLocaleLowerCase("sv") ?? "";
  const now = Date.now();
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm" }).format(now);
  for (let offset = 0; offset < ids.length; offset += 200) {
    const { data, error } = await supabase.from("lots")
      .select("id,lot_number,quantity_kg,produced_on,catch_area,fishing_gear,fishing_gear_code,production_method,is_test,best_before,status,commercial_name,latin_name,products(name,sku),suppliers(name)")
      .in("id", ids.slice(offset, offset + 200)).order("id");
    if (error) throw error;
    for (const lot of data ?? []) {
      const balance = balances.get(lot.id);
      if (!balance || lot.status === "avslutad") continue;
      const recent = balance.received && Date.parse(balance.received) >= now - 14 * 86400000;
      if (!(balance.kg > 0 || balance.pieces > 0 || (recent && (!lot.best_before || lot.best_before >= today)))) continue;
      const product = lot.products;
      const supplier = lot.suppliers;
      const fields = [lot.lot_number, lot.commercial_name, product?.name, product?.sku, supplier?.name];
      if (q && !fields.some(value => value?.toLocaleLowerCase("sv").includes(q))) continue;
      choices.push({ ...lot, product_name: product?.name ?? null, sku: product?.sku ?? null,
        supplier_name: supplier?.name ?? null, saldo_kg: Math.round(balance.kg * 10) / 10,
        senast_mottagen: balance.received,
        lager: locations.get(lot.id) ?? [],
        samma_art: Boolean((latin && lot.latin_name?.toLocaleLowerCase("sv") === latin) ||
          (art && [lot.commercial_name, product?.name].some(value => value?.toLocaleLowerCase("sv").startsWith(art)))),
      });
    }
  }
  return choices.sort((a, b) => Number(b.samma_art) - Number(a.samma_art) ||
    (b.senast_mottagen ?? "").localeCompare(a.senast_mottagen ?? "") || a.lot_number.localeCompare(b.lot_number)).slice(0, 60);
}