export type SellerProduct = { product_id: string; name: string; unit: string; quantity: number };
export type SellerTotals = {
  receipts: number; sales_minor: number; average_minor: number; discount_minor: number;
  return_count: number; return_minor: number; custom_minor: number; custom_pct: number;
  line_count: number; unmapped_lines: number; unmapped_pct: number;
  price_change_count?: number; price_change_minor?: number;
};
export type SellerRow = SellerTotals & { user_id: string; name: string; kg: SellerProduct[]; pieces: SellerProduct[] };
export type SellerReport = { merchant_code: string; currency: string; from: string; to: string; all: boolean; rows: SellerRow[]; totals: SellerTotals };

/** Totals from already server-authorized rows; never combines currencies or expands access. */
export function totalSellerRows(rows: SellerTotals[]): SellerTotals {
  const sum = (key: keyof SellerTotals) => rows.reduce((n, r) => n + Number(r[key] ?? 0), 0);
  const receipts = sum('receipts'), sales_minor = sum('sales_minor'), line_count = sum('line_count');
  const custom_minor = sum('custom_minor'), unmapped_lines = sum('unmapped_lines');
  return { receipts, sales_minor, average_minor: receipts ? sales_minor / receipts : 0,
    discount_minor: sum('discount_minor'), return_count: sum('return_count'), return_minor: sum('return_minor'),
    custom_minor, custom_pct: sales_minor ? custom_minor * 100 / sales_minor : 0,
    line_count, unmapped_lines, unmapped_pct: line_count ? unmapped_lines * 100 / line_count : 0,
    price_change_count: sum('price_change_count'), price_change_minor: sum('price_change_minor') };
}

export const SELLER_COLUMNS: [string, keyof SellerTotals][] = [
  ['Kvitton', 'receipts'], ['Försäljning', 'sales_minor'], ['Snittköp', 'average_minor'],
  ['Rabatter', 'discount_minor'], ['Returer antal', 'return_count'], ['Returer belopp', 'return_minor'],
  ['Fria belopp', 'custom_minor'], ['Fria belopp %', 'custom_pct'], ['Rader', 'line_count'],
  ['Okopplade rader', 'unmapped_lines'], ['Okopplade rader %', 'unmapped_pct'],
  ['Prisändringar antal', 'price_change_count'], ['Prisändringar belopp', 'price_change_minor'],
];
export function sellerCsv(report: SellerReport): string {
  const quote = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const data = [...report.rows, { ...totalSellerRows(report.rows), name: report.all ? 'Summa butik' : 'Summa egna köp' }];
  const body = data.map(r => [r.name, report.currency, ...SELLER_COLUMNS.map(([, key]) => {
    const n = r[key] ?? 0; return key.endsWith('_minor') ? (n / 100).toFixed(2).replace('.', ',') : String(n).replace('.', ',');
  })]);
  return '\uFEFF' + [['Säljare', 'Valuta', ...SELLER_COLUMNS.map(([name]) => name)], ...body].map(r => r.map(quote).join(';')).join('\r\n');
}

export function sellerWeek(now = new Date(), timezone = 'Europe/Stockholm') {
  const day = new Intl.DateTimeFormat('sv-SE', { timeZone: timezone }).format(now);
  const monday = new Date(`${day}T12:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  return { from: monday.toISOString().slice(0, 10), to: day };
}