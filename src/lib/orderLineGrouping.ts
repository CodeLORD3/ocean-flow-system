/** Shared presentation order for wholesale picking and delivery documents. */
export interface CategorizedOrderRow {
  products?: (ProductCategoryFields & { name?: string | null }) | null;
  category?: string | null;
  parent?: ParentCategory;
  name?: string | null;
}
type ParentCategory = { category?: string | null } | { category?: string | null }[] | null;
interface ProductCategoryFields { category?: string | null; parent?: ParentCategory }
const collator = new Intl.Collator("sv-SE");
const product = (row: CategorizedOrderRow) => row.products ?? row;
const parentCategory = (parent?: ParentCategory) => (Array.isArray(parent) ? parent[0] : parent)?.category?.trim();
/** Own category, else the parent product's, else "Övrigt". */
export const orderRowCategory = (row: CategorizedOrderRow) => {
  const p = product(row) as ProductCategoryFields;
  return p.category?.trim() || parentCategory(p.parent) || "Övrigt";
};
/** Fast plockordning; övriga kategorier alfabetiskt, sedan Övrigt, emballage alltid sist. */
export const CATEGORY_ORDER = ["Skaldjur", "Färsk Fisk", "Såser & Röror", "Sillar", "Rökta Produkter", "Löjrom & Kaviar", "Fiskkonserver & Rom", "Delikatesser", "Varmkök", "Frys", "Konserver & Torkat", "Råvaror & Storhushåll", "Frukt & Grönt"];
const categoryKey = (category: string) => category.trim().toLocaleLowerCase("sv-SE");
const fixedRank = new Map(CATEGORY_ORDER.map((c, i) => [categoryKey(c), i]));
const categoryRank = (category: string) => {
  const key = categoryKey(category);
  if (key === "emballage & förbrukning") return CATEGORY_ORDER.length + 2;
  if (key === "övrigt") return CATEGORY_ORDER.length + 1;
  return fixedRank.get(key) ?? CATEGORY_ORDER.length;
};
export function compareOrderRows(a: CategorizedOrderRow, b: CategorizedOrderRow) {
  const ac = orderRowCategory(a), bc = orderRowCategory(b);
  if (categoryKey(ac) !== categoryKey(bc)) return categoryRank(ac) - categoryRank(bc) || collator.compare(ac, bc);
  return collator.compare(product(a).name || "", product(b).name || "");
}
export function groupOrderRows<T extends CategorizedOrderRow>(rows: readonly T[]) {
  const groups: { category: string; lines: T[] }[] = [];
  for (const row of [...rows].sort(compareOrderRows)) {
    const category = orderRowCategory(row);
    const last = groups[groups.length - 1];
    if (last && categoryKey(last.category) === categoryKey(category)) last.lines.push(row);
    else groups.push({ category, lines: [row] });
  }
  return groups;
}
