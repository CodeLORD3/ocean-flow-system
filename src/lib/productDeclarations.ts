import * as XLSX from "xlsx";
import { supabase } from "@/integrations/supabase/client";
import { parseAllergenCell } from "@/lib/allergens";
import type { Tables } from "@/integrations/supabase/types";

export const INGREDIENT_SOURCES = ["recept", "leverantorsspec", "dabas", "manuell"] as const;
export type IngredientSource = typeof INGREDIENT_SOURCES[number];
export const SOURCE_LABELS: Record<string, string> = { recept: "Recept", leverantorsspec: "Leverantörsspecifikation", dabas: "Dabas", manuell: "Manuell", "arv från förälder": "Arv från förälder" };
export type Declaration = Tables<"effective_product_declarations">;

export async function readDeclarations() {
  const rows: Declaration[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("effective_product_declarations").select("*").order("sku").order("id").range(from, from + 999);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) return rows;
  }
}

export function missingDeclarations(rows: Declaration[]) {
  return rows.filter(p => p.active && !p.declaration_not_required && !p.ingredients_text?.trim());
}

/** Presentation only: select loose weight, otherwise the parent, without changing product data. */
export function labelDeclarations(rows: Declaration[]) {
  const byId = new Map(rows.map(p => [p.id, p]));
  const families = new Map<string, { root: Declaration; members: Declaration[] }>();
  for (const p of rows) {
    if (!p.active || !p.id || !p.sku) continue;
    let root = p;
    const seen = new Set([p.id]);
    // Cooking, filleting and other product forms are not packaging-weight variants.
    const weightVariant = /-(?:LOS|KG|ST|\d+(?:[.,]\d+)?(?:HG|KG|G))$/i.test(p.sku) || /\blösvikt\b/i.test(p.name || "");
    while (weightVariant && root.parent_product_id && !seen.has(root.parent_product_id)) {
      const parent = byId.get(root.parent_product_id);
      if (!parent?.id) break;
      seen.add(parent.id);
      root = parent;
    }
    const key = root.id || p.id;
    const family = families.get(key) || { root, members: [] };
    family.members.push(p);
    families.set(key, family);
  }
  return [...families.values()].map(({ root, members }) => {
    const loose = members.find(p => /-LOS$/i.test(p.sku || "") || /\blösvikt\b/i.test(p.name || ""));
    // A loose-weight label without its own list inherits the family's declaration.
    const selected = loose && !loose.ingredients_text?.trim() && root.ingredients_text?.trim()
      ? { ...loose, ingredients_text: root.ingredients_text, allergens: root.allergens, may_contain: root.may_contain,
          sub_ingredients_missing: root.sub_ingredients_missing, effective_source: root.effective_source, ingredients_checked_at: root.ingredients_checked_at }
      : loose || root;
    return { ...selected, label_family_sku: root.sku || selected.sku,
      label_alias_skus: [...new Set([root.sku, ...members.map(p => p.sku)])].filter(Boolean) };
  });
}
export function declarationCounts(rows: Declaration[]) {
  const counts = new Map<string, number>();
  missingDeclarations(rows).forEach(p => counts.set(p.category || "Utan kategori", (counts.get(p.category || "Utan kategori") || 0) + 1));
  return [...counts].sort(([a], [b]) => a.localeCompare(b, "sv"));
}

const WORDS: Record<string, string[]> = {
  fisk: ["fisk", "sill", "matjessill", "ansjovis", "lax", "torsk", "fiskfond", "stenbitsrom"],
  skaldjur: ["skaldjur", "kräftdjur", "hummer", "hummerfond", "krabba", "krabbklor", "räkor", "havskräftor", "havskräftstjärtar", "kräftor"],
  blotdjur: ["blötdjur", "musslor", "ostron", "bläckfisk"], gluten: ["gluten", "vete", "korn", "råg", "havre", "dinkel"],
  agg: ["ägg"], mjolk: ["mjölk", "grädde", "gräddfil", "smör", "crème fraiche", "crème fraîche", "västerbottenost", "parmesan", "färskost"],
  notter: ["nötter", "mandel", "hasselnötter", "valnötter", "cashewnötter", "pistagenötter", "pekannötter", "paranötter", "makadamianötter"],
  jordnotter: ["jordnötter"], soja: ["soja", "sojabönor"], selleri: ["selleri", "rotselleri"],
  senap: ["senap"], sesam: ["sesam", "sesamfrön"], sulfit: ["sulfit", "sulfiter", "svaveldioxid"], lupin: ["lupin"],
};
/** Only presentation changes: preserve order and words, emphasize the declared EU14 ingredient terms. */
export function markIngredientAllergens(text: string, allergens: string[]) {
  const words = [...new Set(allergens.flatMap(code => WORDS[code] ?? []))].sort((a, b) => b.length - a.length);
  const plain = text.replace(/\*/g, "");
  if (!words.length) return plain;
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(^|[^a-zåäö])(${words.map(escape).join("|")})(?=$|[^a-zåäö])`, "gi");
  return plain.replace(regex, (_match, prefix: string, word: string) => `${prefix}*${word.toLocaleUpperCase("sv-SE")}*`);
}

export interface DeclarationImportRow {
  sku: string; ingredients_text: string; ingredients_source: IngredientSource; allergens: string[]; sub_ingredients_missing?: boolean;
}
export interface DeclarationDiff {
  row: DeclarationImportRow; status: "importeras" | "bevarad" | "saknas" | "fel"; before: string; error?: string;
}
export function parseDeclarationCsv(text: string, existing: Declaration[]): DeclarationDiff[] {
  const book = XLSX.read(text.replace(/^\uFEFF/, ""), { type: "string", raw: true });
  const sheet = book.Sheets[book.SheetNames[0]];
  if (!sheet) throw new Error("CSV-filen är tom.");
  const matrix = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, defval: "", raw: false });
  const header = (matrix.shift() ?? []).map(v => String(v).trim());
  for (const col of ["sku", "ingredients_text", "allergens", "ingredients_source"]) {
    if (!header.includes(col)) throw new Error(`Kolumnen ${col} saknas.`);
  }
  const used = new Set<string>();
  return matrix.filter(line => line.some(v => String(v).trim())).map(line => {
    const cell = (name: string) => String(line[header.indexOf(name)] ?? "").trim();
    const sku = cell("sku");
    const parsed = parseAllergenCell(cell("allergens"));
    const source = cell("ingredients_source");
    const row = { sku, ingredients_text: cell("ingredients_text"), ingredients_source: source as IngredientSource, allergens: parsed?.codes ?? [] };
    const product = existing.find(p => p.sku === sku);
    let error = !sku || !row.ingredients_text ? "Artikelnummer eller förteckning saknas." : "";
    if (!INGREDIENT_SOURCES.includes(row.ingredients_source)) error = "Ogiltig källa.";
    if (parsed?.unknown.length) error = `Okända allergener: ${parsed.unknown.join(", ")}`;
    if (used.has(sku)) error = "Dubbelt artikelnummer i filen.";
    used.add(sku);
    return { row, before: product?.ingredients_text ?? "", status: error ? "fel" : !product ? "saknas" : product.ingredients_text?.trim() ? "bevarad" : "importeras", error };
  });
}