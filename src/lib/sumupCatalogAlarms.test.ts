import { describe, expect, it } from "vitest";
import { catalogImportAlarms, type CatalogRun } from "./sumupCatalogAlarms";
const m = { merchant_code: "M1", timezone: "Europe/Stockholm", catalog_robot_enabled: true };
const run = (o: Partial<CatalogRun>): CatalogRun => ({ merchant_code: "M1", kind: "import", status: "ok", rows: 700, actor: "robot", started_at: "2026-12-06T04:35:00Z", finished_at: null, message: null, details: {}, ...o });
const now = new Date("2026-12-06T08:00:00Z");
describe("Katalogimport-larm", () => {
  it("(a) slår när roboten är på och ingen lyckad import före 07:00 finns", () => {
    expect(catalogImportAlarms(m, [], now)).toHaveLength(1);
    expect(catalogImportAlarms(m, [run({})], now)).toEqual([]);
    expect(catalogImportAlarms(m, [run({ started_at: "2026-12-05T04:35:00Z" })], now)).toHaveLength(1);
    expect(catalogImportAlarms(m, [run({ status: "fel" })], now).some(a => a.includes("i dag"))).toBe(true);
    expect(catalogImportAlarms(m, [], new Date("2026-12-06T05:00:00Z"))).toEqual([]);
    expect(catalogImportAlarms({ ...m, catalog_robot_enabled: false }, [], now)).toEqual([]);
  });
  it("(b) senaste import fel", () => { expect(catalogImportAlarms({ ...m, catalog_robot_enabled: false }, [run({ status: "fel", message: "x" })], now)[0]).toContain("misslyckades"); });
  it("(c) rows_sent skiljer sig från exporten", () => {
    expect(catalogImportAlarms({ ...m, catalog_robot_enabled: false }, [run({ rows: 699 }), run({ kind: "export", rows: 700 })], now)).toHaveLength(1);
    expect(catalogImportAlarms({ ...m, catalog_robot_enabled: false }, [run({}), run({ kind: "export", rows: 700 })], now)).toEqual([]);
  });
});
