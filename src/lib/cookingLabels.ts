/** Partietiketter direkt efter kokning: en etikett per kokt parti, kokt vikt, ett exemplar. */
export interface CookedLot { lotId: string; weightKg: number }
export type LotLabelPrinter = (items: { lotId: string; weightKg?: number | null; copies: number }[]) => Promise<unknown>;

export function cookedLotLabelItems(lots: CookedLot[]) {
  return lots.map((l) => ({ lotId: l.lotId, weightKg: Math.round(l.weightKg * 10) / 10, copies: 1 }));
}

export async function printCookedLotLabels(lots: CookedLot[], print: LotLabelPrinter): Promise<void> {
  if (!lots.length) return;
  await print(cookedLotLabelItems(lots));
}
