import { supabase } from "@/integrations/supabase/client";
import { effectiveCost, type EffectiveCost } from "../../supabase/functions/_shared/pricing/effectiveCost";
export { effectiveCost, effectiveCostLabel, COST_SOURCE_LABEL } from "../../supabase/functions/_shared/pricing/effectiveCost";
export type { EffectiveCost, CostSource } from "../../supabase/functions/_shared/pricing/effectiveCost";

/**
 * Hämtar gällande pris för ett antal produkter — används när orderrader skapas,
 * så att priset kan låsas på raden vid ordertillfället.
 */
export async function fetchEffectiveCosts(
  productIds: (string | null | undefined)[],
): Promise<Map<string, EffectiveCost>> {
  const ids = Array.from(new Set(productIds.filter(Boolean) as string[]));
  const map = new Map<string, EffectiveCost>();
  if (ids.length === 0) return map;
  const { data, error } = await supabase
    .from("products")
    .select("id, cost_price, day_price, day_price_lots")
    .in("id", ids);
  if (error) return map;
  for (const row of (data ?? []) as any[]) {
    map.set(row.id, effectiveCost(row));
  }
  return map;
}
