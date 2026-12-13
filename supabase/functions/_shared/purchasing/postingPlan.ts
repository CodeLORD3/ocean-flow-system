/**
 * Bokföringsplan för inköpsrapporter (ren logik, delad mellan klienten och
 * edge-funktionen inkop-morgonrutin).
 */
import { stockQtyToKg, toStockQuantity, toStockUnitPrice, type StockUnit } from "./units.ts";

export interface PostingProduct {
  id: string;
  name?: string | null;
  /** false = spärrad grundprodukt för art med sorteringsregister. */
  purchasable?: boolean | null;
  unit?: string | null;
  shelf_life_days?: number | null;
  weight_per_piece?: number | null;
  nominal_weight_kg?: number | null;
}

export interface PostingLine {
  id: string;
  product_id: string | null;
  product_name: string | null;
  quantity: number | null;
  unit?: string | null;
  unit_price?: number | null;
  line_total?: number | null;
  ordered_quantity?: number | null;
  lot_numbers?: string[] | null;
  batch_quantities?: Record<string, number> | null;
  kolli?: number | null;
  best_before?: string | null;
  catch_area?: string | null;
  catch_date_from?: string | null;
  fishing_gear?: string | null;
  vessel_name?: string | null;
  presentation?: string | null;
  species_fao_code?: string | null;
  latin_name?: string | null;
  zero_price_confirmed?: boolean | null;
}

export interface PlannedLot {
  key: string;
  lotNumber: string;
  productId: string;
  quantityKg: number;
  unitCost: number;
  lineIds: string[];
  parentLineId: string;
  bestBefore: string | null;
  catchArea: string | null;
  catchDateFrom: string | null;
  fishingGear: string | null;
  vesselName: string | null;
  presentation: string | null;
  faoCode: string | null;
  latinName: string | null;
  /** Antal kolli från följesedeln; null när raden delas på flera partier. */
  colli: number | null;
}

export interface PostingPlan {
  lots: PlannedLot[];
  /** Hinder som måste åtgärdas innan bokföring — bokför inte förbi dessa. */
  blockers: string[];
  /** Avvikelser som ska synas men inte spärrar. */
  warnings: string[];
}

const round = (n: number, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

/**
 * Räknar om levererad kvantitet till PRODUKTENS LAGERENHET: antal för
 * styckprodukter, kilo för viktprodukter. Saknas styck- eller lådvikt när
 * omräkning krävs blir det ett hinder i stället för en gissad vikt.
 */
export function quantityToStockUnit(
  line: PostingLine,
  product?: PostingProduct,
): { qty: number | null; unit: StockUnit; reason?: string } {
  return toStockQuantity(line.quantity, line.unit ?? product?.unit, product);
}

/** Bakåtkompatibel vy: kvantiteten uttryckt i kilo (endast för viktvisning). */
export function quantityToKg(
  line: PostingLine,
  product?: PostingProduct,
): { kg: number | null; reason?: string } {
  const res = quantityToStockUnit(line, product);
  if (res.qty === null) return { kg: null, reason: res.reason };
  const kg = stockQtyToKg(res.qty, product);
  return kg === null ? { kg: null, reason: "styckvikt saknas på produkten" } : { kg };
}


/** Jämn fördelning av kvantitet över flera batchnummer — förval i dialogen. */
export function evenBatchSplit(lotNumbers: string[], totalKg: number): Record<string, number> {
  const out: Record<string, number> = {};
  if (!lotNumbers.length) return out;
  const share = round(totalKg / lotNumbers.length);
  lotNumbers.forEach((n, i) => {
    out[n] = i === lotNumbers.length - 1 ? round(totalKg - share * (lotNumbers.length - 1)) : share;
  });
  return out;
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Bygger bokföringsplanen: en rad med flera partinummer delas upp (JHB), och
 * flera rader med samma partinummer slås ihop till ett parti med viktat
 * snittpris (GFA-klubbslag) medan underraderna behålls för spårbarheten.
 */
export function buildPostingPlan(
  lines: PostingLine[],
  opts: {
    products?: PostingProduct[];
    documentNumber?: string | null;
    documentDate?: string | null;
    reportDate?: string | null;
  } = {},
): PostingPlan {
  const productById = new Map((opts.products ?? []).map((p) => [p.id, p]));
  const blockers: string[] = [];
  const warnings: string[] = [];
  const groups = new Map<string, PlannedLot & { value: number }>();
  const arrival = opts.documentDate || opts.reportDate || new Date().toISOString().slice(0, 10);
  const docRef = opts.documentNumber || opts.documentDate || arrival;

  lines.forEach((line, index) => {
    const label = line.product_name || `rad ${index + 1}`;
    if (!line.product_id) {
      blockers.push(`${label}: ingen produkt kopplad`);
      return;
    }
    const product = productById.get(line.product_id);
    // Arter med sorteringsregister får bara bokföras på en storleksvariant.
    if (product && product.purchasable === false) {
      blockers.push(`${label}: grundprodukten är ej inköpsbar — välj storlek`);
      return;
    }
    // Kvantiteten bokförs i produktens lagerenhet: antal för styckprodukter,
    // kilo för viktprodukter.
    const { qty: kg, unit: stockUnit, reason } = quantityToStockUnit(line, product);
    if (kg === null) {
      blockers.push(`${label}: ${reason}`);
      return;
    }
    const u = stockUnit;

    // Priset räknas om till pris per samma enhet som kvantiteten — annars kan
    // en styckvara värderas som om antalet vore kilon.
    const { price: normalizedPrice, reason: priceReason } = toStockUnitPrice(
      line.unit_price,
      line.unit ?? product?.unit,
      product,
    );
    if (normalizedPrice === null) {
      blockers.push(`${label}: ${priceReason}`);
      return;
    }
    const unitPrice = normalizedPrice;
    if (!(unitPrice > 0) && !line.zero_price_confirmed) {
      blockers.push(`${label}: nollpris måste bekräftas manuellt innan bokföring`);
      return;
    }

    // Levererad mängd gäller — beställd mängd ger bara larm vid stor avvikelse.
    const orderedRaw = Number(line.ordered_quantity ?? 0);
    const ordered =
      orderedRaw > 0
        ? toStockQuantity(orderedRaw, line.unit ?? product?.unit, product).qty ?? 0
        : 0;
    if (ordered > 0 && Math.abs(kg - ordered) / ordered > 0.1) {
      warnings.push(
        `${label}: levererat ${round(kg)} ${u} mot beställt ${round(ordered)} ${u} (avvikelse över 10 %)`,
      );
    }

    const lineTotal = Number(line.line_total ?? 0);
    if (lineTotal > 0 && unitPrice > 0 && Math.abs(lineTotal - unitPrice * kg) > Math.max(1, lineTotal * 0.02)) {
      warnings.push(`${label}: radsumman stämmer inte med pris × kvantitet`);
    }

    // Bäst före från leverantören går före beräkning på hållbarhetsdagar.
    const shelfLife = Number(product?.shelf_life_days ?? 0);
    const bestBefore = line.best_before || (shelfLife > 0 ? addDays(arrival, shelfLife) : null);

    const lotNumbers = (line.lot_numbers ?? []).map((n) => String(n).trim()).filter(Boolean);
    let allocation: Record<string, number>;
    if (lotNumbers.length === 0) {
      allocation = { [`FS-${docRef}-${index + 1}`]: kg };
    } else if (lotNumbers.length === 1) {
      allocation = { [lotNumbers[0]]: kg };
    } else {
      const manual = line.batch_quantities ?? null;
      allocation = manual && Object.keys(manual).length ? manual : evenBatchSplit(lotNumbers, kg);
      const sum = Object.values(allocation).reduce((s, v) => s + Number(v || 0), 0);
      if (Math.abs(sum - kg) > 0.005) {
        blockers.push(
          `${label}: fördelningen över partinummer (${round(sum)} ${u}) stämmer inte med levererad kvantitet (${round(kg)} ${u})`,
        );
        return;
      }
    }



    // Kolli kan bara följa med när raden blir ett parti — annars okänd fördelning.
    const lineColli =
      line.kolli != null && Object.keys(allocation).length === 1 ? Number(line.kolli) : null;

    for (const [lotNumber, lotQty] of Object.entries(allocation)) {
      const qty = Number(lotQty || 0);
      if (qty <= 0) continue;
      const key = `${line.product_id}|${lotNumber}`;
      const existing = groups.get(key);
      if (existing) {
        existing.quantityKg = round(existing.quantityKg + qty);
        existing.value = round(existing.value + qty * unitPrice, 4);
        existing.lineIds.push(line.id);
        // Kortast bäst-före vinner när klubbslag slås ihop.
        if (bestBefore && (!existing.bestBefore || bestBefore < existing.bestBefore)) {
          existing.bestBefore = bestBefore;
        }
        existing.catchArea = existing.catchArea || line.catch_area || null;
        existing.vesselName = existing.vesselName || line.vessel_name || null;
        if (lineColli != null) existing.colli = (existing.colli ?? 0) + lineColli;
      } else {
        groups.set(key, {
          key,
          lotNumber,
          productId: line.product_id,
          quantityKg: round(qty),
          value: round(qty * unitPrice, 4),
          unitCost: unitPrice,
          lineIds: [line.id],
          parentLineId: line.id,
          bestBefore,
          catchArea: line.catch_area ?? null,
          catchDateFrom: line.catch_date_from ?? null,
          fishingGear: line.fishing_gear ?? null,
          vesselName: line.vessel_name ?? null,
          presentation: line.presentation ?? null,
          faoCode: line.species_fao_code ?? null,
          latinName: line.latin_name ?? null,
          colli: lineColli,
        });
      }
    }
  });

  const lots = [...groups.values()].map(({ value, ...lot }) => ({
    ...lot,
    unitCost: lot.quantityKg > 0 ? round(value / lot.quantityKg, 4) : 0,
  }));

  return { lots, blockers, warnings };
}

/** Partierna i det format som RPC post_purchase_report tar emot. */
export function postingPayload(plan: PostingPlan) {
  return plan.lots.map((lot) => ({
    supplier_lot_number: lot.lotNumber,
    product_id: lot.productId,
    quantity_kg: lot.quantityKg,
    unit_cost: lot.unitCost || null,
    best_before: lot.bestBefore,
    catch_area: lot.catchArea,
    catch_date_from: lot.catchDateFrom,
    fishing_gear: lot.fishingGear,
    vessel_name: lot.vesselName,
    presentation: lot.presentation,
    fao_code: lot.faoCode,
    latin_name: lot.latinName,
    line_ids: lot.lineIds,
    parent_line_id: lot.parentLineId,
    colli: lot.colli,
  }));
}
