import type { DeclarationImportRow } from "./productDeclarations";

/** User-provided recipes. Missing SKU mappings stay pending, never guess another manufacturer's product. */
export const RECIPE_DECLARATIONS: Array<{ name: string; skus: string[]; text: string; allergens: string[]; missing: boolean }> = [
  { name: "Senapssill", skus: ["KK-013"], text: "Inlagd sill (FISK), majonnäs (ÄGG), SENAP, socker, dill, salt, vitpeppar.", allergens: ["fisk", "agg", "senap"], missing: true },
  { name: "Torslandasill", skus: ["KK-014"], text: "Matjessill (FISK), majonnäs (ÄGG), bostongurka (SENAP), gul lök, gräslök, dill, salt, peppar.", allergens: ["fisk", "agg", "senap"], missing: true },
  { name: "Smögensill", skus: ["KK-015"], text: "Inlagd sill (FISK), majonnäs (ÄGG), crème fraiche (MJÖLK), gräddfil (MJÖLK), stenbitsrom (FISK), rödlök, purjolök, dill.", allergens: ["fisk", "agg", "mjolk"], missing: true },
  { name: "Västerbottensill", skus: ["SI-004"], text: "Inlagd sill (FISK), majonnäs (ÄGG), crème fraiche (MJÖLK), västerbottenost (MJÖLK), parmesan (MJÖLK), vitlök, kryddor.", allergens: ["fisk", "agg", "mjolk"], missing: true },
  { name: "Gubbröra", skus: ["KK-041"], text: "Matjessill (FISK), majonnäs (ÄGG), crème fraiche (MJÖLK), kokt potatis, kokt ÄGG, gul lök, dill, gräslök.", allergens: ["fisk", "agg", "mjolk"], missing: true },
  { name: "Specialsill", skus: ["SI-003"], text: "Syrad sill (FISK), ättika, socker, vatten, gul lök, rödlök, dill, sillkryddor.", allergens: ["fisk"], missing: true },
  { name: "Branteviksill", skus: ["KK-016"], text: "Syrad sill (FISK), ättika, socker, vatten, gul lök, rödlök, dill, sillkryddor; extra socker, lök och kryddmix.", allergens: ["fisk"], missing: true },
  { name: "Hovmästarsås", skus: ["KK-007"], text: "SENAP, socker, rödvinsvinäger, rapsolja, dill, salt, vitpeppar.", allergens: ["senap"], missing: false },
  { name: "Janssons frestelse", skus: ["VK-013", "VK-013-STOR"], text: "Potatis, grädde (MJÖLK), ansjovis (FISK) med spad, ströbröd (VETE).", allergens: ["mjolk", "fisk", "gluten"], missing: false },
  { name: "Hummersoppa", skus: [], text: "Hummerfond (SKALDJUR, vitt vin med SULFITER, cognac, lök, morot, fänkål, ROTSELLERI, vitlök, tomatpuré, rapsolja), grädde (MJÖLK), potatismjöl, dill, salt, peppar.", allergens: ["skaldjur", "sulfit", "selleri", "mjolk"], missing: false },
  { name: "Vitvinssås", skus: [], text: "Fiskfond (FISK), vitt vin (SULFITER), grädde (MJÖLK), smör (MJÖLK), schalottenlök, citron, salt, vitpeppar.", allergens: ["fisk", "sulfit", "mjolk"], missing: false },
  { name: "Sandefjordssås", skus: [], text: "Grädde (MJÖLK), smör (MJÖLK), fiskfond (FISK), vitt vin (SULFITER), dill, gräslök, citron.", allergens: ["mjolk", "fisk", "sulfit"], missing: false },
  { name: "Hummersås", skus: [], text: "Hummerfond (SKALDJUR), grädde (MJÖLK), smör (MJÖLK), cognac, tomatpuré.", allergens: ["skaldjur", "mjolk"], missing: false },
];
export const mappedRecipeRows = (): DeclarationImportRow[] => RECIPE_DECLARATIONS.flatMap(r => r.skus.map(sku => ({ sku, ingredients_text: r.text, ingredients_source: "recept", allergens: r.allergens, sub_ingredients_missing: r.missing })));