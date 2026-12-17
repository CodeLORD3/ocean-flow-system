/** Shared presentation order for wholesale picking and delivery documents. */
export interface CategorizedOrderRow {
  products?: { category?: string | null; name?: string | null } | null;
  category?: string | null;
  name?: string | null;
}
const collator = new Intl.Collator("sv-SE");
const product = (row: CategorizedOrderRow) => row.products ?? row;
export const orderRowCategory = (row: CategorizedOrderRow) => product(row).category?.trim() || "Övrigt";
export function compareOrderRows(a: CategorizedOrderRow, b: CategorizedOrderRow) {
  const ac = orderRowCategory(a), bc = orderRowCategory(b);
  if (ac !== bc) {
    if (ac === "Övrigt") return 1;
    if (bc === "Övrigt") return -1;
    return collator.compare(ac, bc);
  }
  return collator.compare(product(a).name || "", product(b).name || "");
}
export function groupOrderRows<T extends CategorizedOrderRow>(rows: readonly T[]) {
  const groups: { category: string; lines: T[] }[] = [];
  for (const row of [...rows].sort(compareOrderRows)) {
    const category = orderRowCategory(row);
    const last = groups[groups.length - 1];
    if (last?.category === category) last.lines.push(row);
    else groups.push({ category, lines: [row] });
  }
  return groups;
}
