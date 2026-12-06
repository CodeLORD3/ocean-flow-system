import { describe, expect, it } from 'vitest';
import { payoutRow, syncPayouts } from '../../supabase/functions/_shared/sumupS3';
import { vi } from 'vitest';
import { totalSellerRows, type SellerTotals } from './sumupSellers';
describe('S3 payouts and seller price deviations', () => {
  it('payout major units become minor units', () => {
    const row = payoutRow('MCNGCU6L', { id: 12, date: '2026-12-01', amount: 132.45, fee: 3.12, currency: 'CHF', status: 'SUCCESSFUL', type: 'PAYOUT' });
    expect([row.amount_minor, row.fee_minor, row.payout_id]).toEqual([13245, 312, '12']);
  });
  it('account numbers and arbitrary fields are not stored', () => {
    const row = payoutRow('M', { id: 12, date: '2026-12-01', amount: 100, fee: 1, currency: 'CHF', iban: 'do-not-store', bank: { account: 'do-not-store' }, reference: 'do-not-store' });
    expect(Object.keys(row.raw)).toEqual(['id', 'type', 'amount', 'date', 'currency', 'fee', 'status', 'transaction_code']);
    expect(JSON.stringify(row)).not.toContain('do-not-store');
  });
  it('unsupported transaction count stays unknown, not fabricated zero', () => {
    expect(payoutRow('M', { id: 12, date: '2026-12-01', amount: 100, fee: 1, currency: 'CHF' }).transaction_count).toBeNull();
  });
  it('rejects invalid payout amounts', () => {
    expect(() => payoutRow('M', { id: 12, date: '2026-12-01', amount: 'bad', fee: 1, currency: 'CHF' })).toThrow();
  });
  it('repeated fetches use the same profile and payout id without creating duplicates', async () => {
    const saved = new Map<string, unknown>();
    const upsert = vi.fn(async (rows: ReturnType<typeof payoutRow>[], options: { onConflict: string }) => {
      expect(options.onConflict).toBe('merchant_code,payout_id');
      for (const row of rows) saved.set(`${row.merchant_code}:${row.payout_id}`, row);
      return { error: null };
    });
    const request = vi.fn(async (_url: string) => new Response(JSON.stringify([{ id: 12, date: '2026-12-01', amount: 132.45, fee: 3.12, currency: 'CHF', type: 'PAYOUT' }])));
    vi.stubGlobal('fetch', request);
    try {
      const db = { from: () => ({ upsert }), rpc: async () => ({ data: null, error: null }) };
      const m = { merchant_code: 'MCNGCU6L', currency: 'CHF', timezone: 'Europe/Zurich' };
      await syncPayouts(db, m, 'test-only', new Date('2026-12-06T12:00:00Z'));
      await syncPayouts(db, m, 'test-only', new Date('2026-12-06T12:00:00Z'));
      expect(saved.size).toBe(1);
      expect(String(request.mock.calls[0]?.[0])).toContain('start_date=2026-11-23&end_date=2026-12-06');
    } finally { vi.unstubAllGlobals(); }
  });
  it('seller deviations sum signed changes without mixing them with sales', () => {
    const row: SellerTotals = { receipts: 1, sales_minor: 35000, average_minor: 35000, discount_minor: 0, return_count: 0, return_minor: 0, custom_minor: 0, custom_pct: 0, line_count: 1, unmapped_lines: 0, unmapped_pct: 0, price_change_count: 1, price_change_minor: -3077 };
    expect(totalSellerRows([row, { ...row, price_change_minor: 1077 }])).toMatchObject({ price_change_count: 2, price_change_minor: -2000, sales_minor: 70000 });
  });
});