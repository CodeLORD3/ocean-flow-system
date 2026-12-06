export type CostSource = "day_price" | "cost_price";

export interface EffectiveCost {
  /** Gällande pris per enhet som all prissättning utgår från. */
  value: number;
  source: CostSource;
  /** Antal aktiva partier bakom dagspriset (0 när reservpris används). */
  lots: number;
}

export const COST_SOURCE_LABEL: Record<CostSource, string> = {
  day_price: "Dagspris",
  cost_price: "Reservpris",
};

/**
 * Dagspriset gäller när produkten har aktivt dagspris (fler än 0 aktiva partier).
 * Annars faller vi tillbaka på det manuella reservpriset (`cost_price`).
 */
export function effectiveCost(p: any): EffectiveCost {
  const dayPrice = Number(p?.day_price ?? 0);
  const lots = Number(p?.day_price_lots ?? 0);
  if (dayPrice > 0 && lots > 0) {
    return { value: dayPrice, source: "day_price", lots };
  }
  return { value: Number(p?.cost_price ?? 0), source: "cost_price", lots: 0 };
}

export function effectiveCostLabel(p: any): string {
  return COST_SOURCE_LABEL[effectiveCost(p).source];
}

