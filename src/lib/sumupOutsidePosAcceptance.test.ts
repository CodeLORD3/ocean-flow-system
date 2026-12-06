import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { diffCatalog, parseSumupCatalogBuffer, posCategorySet, selectCatalogRows, SUMUP_IMPORT_HEADER, type CatalogProfile } from './sumupCatalog';

describe('S4b komplettering: syntetisk SumUp-fil med fem verkliga SKU', () => {
  it('47 kolumner, tre kassavaror och exakt två utanför kassasortimentet', () => {
    const file = readFileSync('test/fixtures/sumup-synthetic-outside-pos-5.csv');
    const buffer = new Uint8Array(file).buffer;
    const pos = parseSumupCatalogBuffer(buffer);
    expect(file.toString('utf8').replace(/^\uFEFF/, '').split(/\r?\n/)[0].split(',')).toEqual([...SUMUP_IMPORT_HEADER]);
    expect(SUMUP_IMPORT_HEADER).toHaveLength(47);
    expect(pos).toHaveLength(5);
    const profile: CatalogProfile = { merchant_code: 'MV3QH48B', store_id: '4d208dcf-cfc0-4724-b2bd-80e72a8337c8', store_name: 'Eriksberg', store_code: '', country: 'SE', currency: 'SEK', legal_entity_id: 'fsab-se', legal_name: '', timezone: 'Europe/Stockholm' };
    const products = pos.map(row => ({ id: row.sku ?? '', sku: row.sku, name: row.name, category: row.category, unit: row.unit === 'weight.kilogram' ? 'kg' : 'st', active: true, barcode: null, image_url: null, day_price: null, retail_suggested: null }));
    const items = pos.map(row => ({ product_id: row.sku ?? '', price_inc_vat: row.price ?? 0, valid_from: '2026-12-01' }));
    const catalog = selectCatalogRows(items, products, [], [{ legal_entity_id: 'fsab-se', category: null, rate: 6, valid_from: null, valid_to: null }], profile, '2026-12-06', posCategorySet([
      { category: 'Delikatesser', in_pos: true }, { category: 'Bröd & Bakverk', in_pos: false }, { category: 'Godis & Choklad', in_pos: false },
    ]));
    const diff = diffCatalog(catalog.rows, pos, catalog.knownSkus, catalog.outsidePosSkus);
    expect(diff.outsidePos).toBe(2);
    expect(diff.matched).toBe(3);
    expect(diff.rows.filter(row => row.kind === 'utanfor_kassasortiment').map(row => row.sku)).toEqual(['BRO-025', 'GOD-001']);
  });
});