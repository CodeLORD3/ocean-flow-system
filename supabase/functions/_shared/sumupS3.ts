import { SumupClient, profileDate } from './sumup.ts';
type S3Client = { from: (table: string) => any; rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{ data: any; error: unknown }> };

export function payoutRow(merchant: string, value: unknown) {
  if (!value || typeof value !== 'object') throw new Error('Ogiltig utbetalning');
  const v = value as Record<string, unknown>;
  if (!['string', 'number'].includes(typeof v.id) || !/^\d{4}-\d{2}-\d{2}$/.test(String(v.date)) || !Number.isFinite(Number(v.amount)) || !Number.isFinite(Number(v.fee)) || !/^[A-Z]{3}$/.test(String(v.currency))) throw new Error('Ogiltig utbetalning');
  // Allowlist instead of a blacklist: no account, routing or arbitrary API fields survive.
  const raw = Object.fromEntries(['id', 'type', 'amount', 'date', 'currency', 'fee', 'status', 'transaction_code'].map(k => [k, v[k] ?? null]));
  return { merchant_code: merchant, payout_id: String(v.id), payout_date: String(v.date), amount_minor: Math.round(Number(v.amount) * 100), fee_minor: Math.round(Number(v.fee) * 100), currency: String(v.currency), status: String(v.status ?? ''), transaction_count: typeof v.transaction_count === 'number' && Number.isInteger(v.transaction_count) ? v.transaction_count : null, raw, fetched_at: new Date().toISOString() };
}

export async function syncPayouts(db: S3Client, m: { merchant_code: string; timezone: string; currency: string }, key: string, now = new Date()) {
  const end = profileDate(now, m.timezone);
  const start = new Date(`${end}T12:00:00Z`); start.setUTCDate(start.getUTCDate() - 13);
  const startDate = start.toISOString().slice(0, 10);
  const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const url = `https://api.sumup.com/v1.0/merchants/${encodeURIComponent(m.merchant_code)}/payouts?start_date=${startDate}&end_date=${end}&limit=9999&order=desc`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' }, signal: controller.signal });
    if (!res.ok) { await res.body?.cancel(); return { http_status: res.status, count: 0, error: 'Utbetalningar kunde inte hämtas', start_date: startDate, end_date: end }; }
    const input: unknown = await res.json();
    if (!Array.isArray(input) || input.length >= 9999) throw new Error('Utbetalningslista ofullständig');
    const rows = input.map(v => payoutRow(m.merchant_code, v));
    if (rows.some(r => r.currency !== m.currency)) throw new Error('Valutaavvikelse i utbetalning');
    if (rows.length) { const { error } = await db.from('sumup_payouts').upsert(rows, { onConflict: 'merchant_code,payout_id' }); if (error) throw new Error('Utbetalningar kunde inte sparas'); }
    return { http_status: res.status, count: rows.filter(r => r.raw.type === 'PAYOUT').length, deduction_count: rows.filter(r => r.raw.type !== 'PAYOUT').length, start_date: startDate, end_date: end, payouts: rows.map(r => ({ payout_id: r.payout_id, date: r.payout_date, amount_minor: r.amount_minor, fee_minor: r.fee_minor, currency: r.currency, transaction_count: r.transaction_count, type: r.raw.type })) };
  } finally { clearTimeout(timer); }
}

export async function syncRefundEvents(db: S3Client, m: { merchant_code: string }, key: string, now = new Date()) {
  const history = await new SumupClient(key).history(m.merchant_code, new Date(now.getTime() - 7 * 86400000).toISOString(), 100, 100);
  let created = 0, duplicates = 0;
  for (const h of history) {
    if ((h.transaction_type ?? h.type) !== 'REFUND' || !['SUCCESSFUL', 'REFUNDED', 'PAID'].includes(h.status)) continue;
    const safe = { transaction_code: h.transaction_code, transaction_type: 'REFUND', amount: h.amount, currency: h.currency, timestamp: h.timestamp };
    const { data, error } = await db.rpc('sumup_process_refund', { _merchant: m.merchant_code, _refund: safe });
    if (error) throw new Error('REFUND kunde inte bearbetas');
    if (data?.status === 'bearbetad') created++; else duplicates++;
  }
  return { created, duplicates };
}