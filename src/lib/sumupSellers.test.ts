import { describe, expect, it } from 'vitest';
import { sellerWeek, totalSellerRows, type SellerTotals } from './sumupSellers';

const row: SellerTotals = { receipts: 221, sales_minor: 2230812, average_minor: 0,
  discount_minor: 0, return_count: 0, return_minor: 0, custom_minor: 493500,
  custom_pct: 0, line_count: 815, unmapped_lines: 764, unmapped_pct: 0 };
describe('SumUp seller aggregates', () => {
  it('221 receipts and 22 308,12 CHF yield an average of 100,94 CHF', () => {
    expect(totalSellerRows([row]).average_minor / 100).toBeCloseTo(100.94172, 5);
  });
  it('4 935 CHF of custom amounts are 22,122 percent of sales', () => {
    expect(totalSellerRows([row]).custom_pct).toBeCloseTo(22.122, 3);
  });
  it('764 of 815 unmapped lines are 93,7423 percent', () => {
    expect(totalSellerRows([row]).unmapped_pct).toBeCloseTo(93.7423, 4);
  });
  it('sums discounts without weighting by receipts or doubling lines', () => {
    expect(totalSellerRows([{ ...row, discount_minor: 125 }, { ...row, discount_minor: 275 }]).discount_minor).toBe(400);
  });
  it('sums signed sales and absolute return amounts', () => {
    const refund = { ...row, receipts: 1, sales_minor: -5000, custom_minor: -1000, return_count: 1, return_minor: 5000, line_count: 1, unmapped_lines: 0 };
    const total = totalSellerRows([row, refund]);
    expect(total.sales_minor).toBe(2225812);
    expect(total.return_count).toBe(1);
    expect(total.return_minor).toBe(5000);
    expect(total.custom_minor).toBe(492500);
  });
  it('recomputes percentages from totals instead of averaging per-person shares', () => {
    const total = totalSellerRows([{ ...row, receipts: 2, sales_minor: 10000, custom_minor: 5000, line_count: 10, unmapped_lines: 1 }, { ...row, receipts: 1, sales_minor: 1000, custom_minor: 0, line_count: 1, unmapped_lines: 1 }]);
    expect(total.average_minor).toBeCloseTo(11000 / 3);
    expect(total.custom_pct).toBeCloseTo(5000 / 11000 * 100);
    expect(total.unmapped_pct).toBeCloseTo(2 / 11 * 100);
  });
  it('empty results do not create fictitious sales', () => {
    expect(totalSellerRows([])).toEqual({ receipts: 0, sales_minor: 0, average_minor: 0, discount_minor: 0, return_count: 0, return_minor: 0, custom_minor: 0, custom_pct: 0, line_count: 0, unmapped_lines: 0, unmapped_pct: 0, price_change_count: 0, price_change_minor: 0 });
  });
  it('week starts Monday in the store timezone', () => {
    expect(sellerWeek(new Date('2026-12-06T23:30:00Z'), 'Europe/Zurich')).toEqual({ from: '2026-12-07', to: '2026-12-07' });
    expect(sellerWeek(new Date('2026-12-06T17:53:00Z'), 'Europe/Stockholm')).toEqual({ from: '2026-11-30', to: '2026-12-06' });
  });
});