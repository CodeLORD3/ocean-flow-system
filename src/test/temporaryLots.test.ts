import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { ensureTemporaryLot, temporaryLotInput, temporaryLotsToComplete, type TemporaryLotRow, type TemporaryLotStore, type TemporaryLotToComplete } from "@/lib/temporaryLots";
import { latestCreatedLabelLot } from "@/lib/labelWholesaleLots";

const html = readFileSync("public/etiketter/etiketter-makrill.html", "utf8");
const RAD = "11111111-1111-4111-8111-111111111111", RAD2 = "22222222-2222-4222-8222-222222222222", ORDER = "015ca024-0000-4000-8000-000000000000";

function memory() {
  const lots: (TemporaryLotRow & Record<string, unknown>)[] = [];
  const inserts: Record<string, unknown>[] = [];
  const product = { id: "p-hummer", sku: "FS-010", name: "Hummer", latin_name: "Homarus gammarus" };
  const store: TemporaryLotStore = {
    find: async radId => lots.find(lot => (lot.field_sources as Record<string, unknown>).order_rad_id === radId && lot.status !== "avslutad") ?? null,
    product: async sku => (sku === product.sku ? product : null),
    productById: async id => (id === product.id ? product : null),
    insert: async row => {
      inserts.push(row);
      const lot = { ...row, id: `lot-${lots.length + 1}`, lot_number: `IL-FSAB-2026-${2000 + lots.length}`, fishing_gear_code: null } as TemporaryLotRow & Record<string, unknown>;
      lots.push(lot);
      return lot;
    },
  };
  return { store, lots, inserts };
}

describe("tillfälligt officiellt parti", () => {
  it("skapar ett parti per orderrad och återanvänder det vid nästa utskrift", async () => {
    const { store, lots, inserts } = memory();
    const first = await ensureTemporaryLot(store, { sku: "FS-010", rad_id: RAD, order_id: ORDER, kg: 2.34 }, "2026-12-15");
    const again = await ensureTemporaryLot(store, { sku: "FS-010", rad_id: RAD, order_id: ORDER, kg: 9 }, "2026-12-16");
    expect(first.created).toBe(true);
    expect(again.created).toBe(false);
    expect(again.lot.id).toBe(first.lot.id);
    expect(again.product?.sku).toBe("FS-010");
    expect(lots).toHaveLength(1);
    expect(inserts).toHaveLength(1);
    const other = await ensureTemporaryLot(store, { sku: "FS-010", rad_id: RAD2, order_id: ORDER, kg: 0 }, "2026-12-15");
    expect(other.lot.id).not.toBe(first.lot.id);
    expect(lots).toHaveLength(2);
  });
  it("sätter beställda fält och låter databasen ge bolag och partinummer som vid inleverans", async () => {
    const { store, inserts } = memory();
    await ensureTemporaryLot(store, { sku: "FS-010", rad_id: RAD, order_id: ORDER, kg: 2.34 }, "2026-12-15");
    expect(inserts[0]).toEqual({ product_id: "p-hummer", latin_name: "Homarus gammarus", commercial_name: "Hummer", quantity_kg: 2.3,
      status: "aktiv", produced_on: "2026-12-15", production_method: null, catch_area: null, fishing_gear: null,
      field_sources: { tillfalligt: true, kalla: "etiketter hela ordern", order_id: ORDER, order_rad_id: RAD } });
    expect(Object.keys(inserts[0])).not.toContain("lot_number");
    expect(Object.keys(inserts[0])).not.toContain("legal_entity_id");
  });
  it("okänd vikt blir 0 kg, okänd produkt och ogiltig orderrad nekas utan att något skapas", async () => {
    const { store, inserts } = memory();
    expect(temporaryLotInput({ sku: "FS-010", rad_id: RAD, order_id: ORDER, kg: "x" }).kg).toBe(0);
    expect(temporaryLotInput({ sku: "FS-010", rad_id: RAD, order_id: ORDER, kg: -3 }).kg).toBe(0);
    await expect(ensureTemporaryLot(store, { sku: "SAKNAS", rad_id: RAD, order_id: ORDER, kg: 1 })).rejects.toThrow("finns inte i produktregistret");
    await expect(ensureTemporaryLot(store, { sku: "FS-010", rad_id: "abc", order_id: ORDER, kg: 1 })).rejects.toThrow("Ogiltig orderrad");
    await expect(ensureTemporaryLot(store, { sku: "", rad_id: RAD, order_id: ORDER, kg: 1 })).rejects.toThrow("artikelnummer");
    expect(inserts).toHaveLength(0);
  });
  it("listan för komplettering tar bara partier där område, redskap eller metod saknas, senast skapat först", () => {
    const lot = (over: Partial<TemporaryLotToComplete>): TemporaryLotToComplete => ({ id: "a", lot_number: "IL-1", created_at: "2026-12-15T08:00:00Z",
      catch_area: "FAO 27", fishing_gear: "Burar", production_method: "Fångad", status: "aktiv", commercial_name: null, products: { name: "Hummer" }, ...over });
    const out = temporaryLotsToComplete([lot({ id: "klar" }), lot({ id: "omrade", catch_area: null }), lot({ id: "redskap", fishing_gear: " ", created_at: "2026-12-16T08:00:00Z" }),
      lot({ id: "metod", production_method: "", created_at: "2026-12-14T08:00:00Z" }), lot({ id: "slut", catch_area: null, status: "avslutad" })]);
    expect(out.map(x => x.id)).toEqual(["redskap", "omrade", "metod"]);
  });
});

describe("senast skapade partiet (regel 2)", () => {
  const lot = (id: string, sku: string, created_at: string, latin: string | null = null, is_test = false) => ({ id, created_at, is_test, latin_name: latin, products: { sku } });
  it("tar radens artikelnummer eller alias före samma art, och det senast skapade", () => {
    const all = [lot("art", "X-1", "2026-12-14T08:00:00Z", "Homarus gammarus"), lot("gammal", "FS-010", "2026-11-01T08:00:00Z"), lot("alias", "FS-010-KG", "2026-12-01T08:00:00Z")];
    expect(latestCreatedLabelLot(all, { skus: ["FS-010", "FS-010-KG"], latin: "Homarus gammarus" })?.id).toBe("alias");
  });
  it("faller tillbaka på samma art och tar aldrig testregistreringar", () => {
    const all = [lot("test", "FS-010", "2026-12-15T08:00:00Z", null, true), lot("art1", "X-1", "2026-12-10T08:00:00Z", "homarus gammarus"), lot("art2", "X-2", "2026-12-12T08:00:00Z", "Homarus gammarus"), lot("annan", "X-3", "2026-12-14T08:00:00Z", "Gadus morhua")];
    expect(latestCreatedLabelLot(all, { skus: ["FS-010"], latin: "Homarus gammarus" })?.id).toBe("art2");
    expect(latestCreatedLabelLot(all, { skus: ["FS-010"], latin: "" })).toBeNull();
    expect(latestCreatedLabelLot([], { skus: ["FS-010"], latin: "Homarus gammarus" })).toBeNull();
  });
});

describe("hela ordern: partiregelns tre steg", () => {
  const block = html.slice(html.indexOf("/* RENA-ORDERREGLER-START */"), html.indexOf("/* RENA-ORDERREGLER-SLUT */"));
  const { orderPartiSteg } = new Function(`${block}; return { orderPartiSteg };`)() as { orderPartiSteg: (partier: unknown[] | null, skus: string[], senast: { id: string } | null) => { steg: number; id: string } };
  it("inlevererat parti vinner, sedan senast skapat, annars tillfälligt parti", () => {
    const iLager = [{ id: "lager", sku: "FS-010", mottagen: "2026-12-14T08:00:00Z", bastFore: null, nr: "P1" }];
    expect(orderPartiSteg(iLager, ["FS-010"], { id: "senast" })).toEqual({ steg: 1, id: "lager" });
    expect(orderPartiSteg([], ["FS-010"], { id: "senast" })).toEqual({ steg: 2, id: "senast" });
    expect(orderPartiSteg([], ["FS-010"], null)).toEqual({ steg: 3, id: "" });
    expect(orderPartiSteg([{ id: "annan", sku: "X", sammaArt: false }], ["FS-010"], null)).toEqual({ steg: 3, id: "" });
  });
  it("överstyrd utskrift räknar tillfälliga partier i frågan och märker loggraden", () => {
    expect(html).toContain('" rader saknar parti, " + nya.length + " rader får ett tillfälligt parti."');
    expect(html).toContain("r.L && r.L.tillfalligt ? { tillfalligt_parti: true } : {}");
  });
});

describe("allergener när ingrediensförteckningen saknas", () => {
  const dom = new JSDOM(html, { url: "http://localhost", runScripts: "dangerously" });
  const label = (p: string) => dom.window.eval(`etikett(Object.assign({grp:"sill",fam:"prov",id:"prov",namn:"Prov",hb:10,erp:[],kan:[]}, ${p})).innerHTML`) as string;
  it("trycker Innehåller i versaler och Kan innehålla spår av, utan ingrediensrad", () => {
    expect(dom.window.eval('!!GRP.sill.ingr')).toBe(true);
    const h = label('{ingr:"",alg:["fisk","senap"],kan:["agg","fisk"]}');
    expect(h).not.toContain("Ingredienser:");
    expect(h).toMatch(/<p>Innehåller: <b>FISK, SENAP<\/b><\/p>/);
    expect(h).toMatch(/<p>Kan innehålla spår av ägg\.<\/p>/);
  });
  it("bristen står kvar i kontrollen", () => {
    expect(dom.window.eval('brister({grp:"sill",fam:"prov",id:"prov",namn:"Prov",hb:10,ingr:"",alg:["fisk"]})').join(" ")).toContain("Ingrediensförteckning saknas i produktregistret.");
  });
  it("utan allergener trycks ingen Innehåller-rad, men spår står kvar", () => {
    const h = label('{ingr:"",alg:[],kan:["agg"]}');
    expect(h).not.toContain("Innehåller:");
    expect(h).toContain("Kan innehålla spår av ägg.");
    expect(label('{ingr:"",alg:[],kan:[]}')).not.toMatch(/Innehåller:|Kan innehålla/);
  });
  it("med förteckning är etiketten som förut", () => {
    const h = label('{ingr:"*sill*, salt",alg:["fisk"],kan:["agg"]}');
    expect(h).toContain("<b>Ingredienser:</b>");
    expect(h).not.toContain("Innehåller:");
    expect(h).toContain("Kan innehålla spår av ägg.");
  });
  it("grupper utan ingredienskrav är oförändrade", () => {
    expect(dom.window.eval('!GRP.fisk.ingr')).toBe(true);
    expect(dom.window.eval('etikett({grp:"fisk",fam:"f",id:"f",namn:"Torsk",hb:5,alg:["fisk"],kan:[]}).innerHTML')).toContain("<p>Innehåller: <b>FISK</b></p>");
  });
});
