import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { INKOPSLAGER_ID, assertInkopslager, morningSkipReason, morningStatus, morningStaleCutoff, stockholmHour } from "../../supabase/functions/_shared/purchasing/morningRoutine";
import { buildPostingPlan, postingPayload } from "@/lib/purchaseReportPosting";
import { matchProduct } from "@/lib/foljesedelMatch";
import * as sharedMatch from "../../supabase/functions/_shared/purchasing/foljesedelMatch";
import * as sharedPlan from "../../supabase/functions/_shared/purchasing/postingPlan";

describe("morgonrutinens fasta Inköpslager", () => {
  const location = { id: INKOPSLAGER_ID, active: true, location_type: "inkopslager" };
  it("använder Baldvins beslutade lager", () => {
    expect(INKOPSLAGER_ID).toBe("bc20731d-aacc-448f-a988-8a36bfac9735");
    expect(() => assertInkopslager(location)).not.toThrow();
  });
  it("stoppar när platsen saknas", () => {
    expect(() => assertInkopslager(null)).toThrow("saknas");
  });
  it("stoppar ett inaktivt lager", () => {
    expect(() => assertInkopslager({ ...location, active: false })).toThrow("inte aktivt");
  });
  it("stoppar fel lagertyp", () => {
    expect(() => assertInkopslager({ ...location, location_type: "grossistlager" })).toThrow("fel lagertyp");
  });
  it("använder inte Fiskhamnen auktion", () => {
    expect(() => assertInkopslager({ ...location, id: "040d6e82-eac6-4dd7-b07c-7dc857be3fc3" })).toThrow("saknas");
  });
});

describe("schemaläggarens autentiserade anrop", () => {
  const source = readFileSync("supabase/functions/inkop-morgonrutin/index.ts", "utf8");
  const start = source.indexOf("  const action = parsed.data.action;");
  const end = source.indexOf("  let runId:", start);
  if (start < 0 || end < 0) throw new Error("Morgonrutinens anropsregler saknas");
  const evaluate = new Function("parsed", "isCron", "stockholmHour", "json",
    source.slice(start, end) + "return { preview };");
  const check = (action: string, isCron: boolean, hour: number) =>
    evaluate({ data: { action } }, isCron, () => hour, (body: unknown, status = 200) => ({ body, status }));

  it("tillåter preview med schemaläggarens autentisering även utanför 08", () => {
    expect(check("preview", true, 15)).toEqual({ preview: true });
  });
  it("tillåter run med schemaläggarens autentisering även utanför 08", () => {
    expect(check("run", true, 15)).toEqual({ preview: false });
  });
  it("behåller timgränsen för daily", () => {
    expect(check("daily", true, 7)).toHaveProperty("body.skipped");
    expect(check("daily", true, 8)).toEqual({ preview: false });
  });
  it("behåller förbudet mot daily för adminanrop", () => {
    expect(check("daily", false, 8)).toHaveProperty("status", 400);
  });
  it("loggar server för run och behåller schema respektive admin", () => {
    const expression = source.match(/\.insert\(\{ trigger: (.+?), message: 'Körningen pågår'/)?.[1];
    if (!expression) throw new Error("Körningens trigger saknas");
    const trigger = new Function("isCron", "action", `return ${expression};`);
    expect(trigger(true, "run")).toBe("server");
    expect(trigger(true, "daily")).toBe("schema");
    expect(trigger(false, "run")).toBe("admin");
  });
});

describe("morgonrutinens hoppa-över-regel", () => {
  it("sätter gränsen för avbruten körning till 20 minuter", () => {
    expect(morningStaleCutoff(new Date("2026-12-13T14:43:04Z"))).toBe("2026-12-13T14:23:04.000Z");
  });
  it("hoppar över Grönsakshallen och PACAGrönt", () => {
    expect(morningSkipReason({ supplier_name: "Grönsakshallen", file_name: "x.pdf" })).toMatch(/Grönsakshallen/);
    expect(morningSkipReason({ supplier_name_raw: "PACA Grönt AB", file_name: "x.pdf" })).toMatch(/PACAGrönt/);
  });
  it("hoppar över Stockholm, Ålsten och Kungsholmen i filnamnet", () => {
    expect(morningSkipReason({ file_name: "STOCKHOLM 8 DECEMBER.pdf", supplier_name: "GFA" })).toMatch(/Stockholm/i);
    expect(morningSkipReason({ file_name: "Ålsten 9 dec.pdf" })).toMatch(/Ålsten/);
    expect(morningSkipReason({ file_name: "kungsholmen.pdf" })).toMatch(/kungsholmen/i);
  });
  it("hoppar över annan valuta än bolagets", () => {
    expect(morningSkipReason({ file_name: "a.pdf", supplier_currency: "NOK" })).toMatch(/NOK/);
  });
  it("släpper igenom vanliga följesedlar", () => {
    expect(morningSkipReason({ file_name: "GFA_Följesedel_2026-12-09.pdf", supplier_name: "GFA (Göteborgs Fiskauktion)", supplier_currency: "SEK" })).toBeNull();
  });
  it("status och svensk timme", () => {
    expect(morningStatus(0, 0)).toBe("ok");
    expect(morningStatus(1, 2)).toBe("delvis");
    expect(morningStatus(1, 0)).toBe("fel");
    expect(stockholmHour(new Date("2026-12-14T07:20:00Z"))).toBe(8);
    expect(stockholmHour(new Date("2026-06-15T06:20:00Z"))).toBe(8);
  });
});

describe("delad kod ger samma resultat i klient och edge-funktion", () => {
  it("klientens moduler är den delade koden", () => {
    expect(matchProduct).toBe(sharedMatch.matchProduct);
    expect(buildPostingPlan).toBe(sharedPlan.buildPostingPlan);
  });
  it("planen och RPC-underlaget", () => {
    const plan = buildPostingPlan(
      [{ id: "l1", product_id: "p1", product_name: "Torsk", quantity: 12.5, unit: "kg", unit_price: 80, line_total: 1000, lot_numbers: ["10012.6194994"], kolli: 2 }],
      { products: [{ id: "p1", unit: "kg", shelf_life_days: 4, purchasable: true }], documentDate: "2026-12-14" },
    );
    expect(plan.blockers).toEqual([]);
    expect(postingPayload(plan)).toEqual([expect.objectContaining({
      supplier_lot_number: "10012.6194994", product_id: "p1", quantity_kg: 12.5, unit_cost: 80, best_before: "2026-12-18", colli: 2, line_ids: ["l1"],
    })]);
    const blocked = buildPostingPlan([{ id: "l2", product_id: null, product_name: "Okänd", quantity: 1 }]);
    expect(blocked.blockers).toEqual(["Okänd: ingen produkt kopplad"]);
  });
});
