import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { labelDeclarations, labelStem, type Declaration } from "@/lib/productDeclarations";

const product = (sku: string, over: Partial<Declaration> = {}): Declaration =>
  ({ id: sku, sku, name: sku, category: "Delikatesser", active: true, ingredients_text: null, own_ingredients_text: null, declaration_not_required: false, ...over } as Declaration);
const child = (sku: string, parent: string, over: Partial<Declaration> = {}) => product(sku, { parent_product_id: parent, ...over });
/** Etiketten som ett artikelnummer får: [etikettens sku, familj, rot]. */
function labelOf(rows: Declaration[], sku: string) {
  const label = labelDeclarations(rows).find(p => p.label_alias_skus.includes(sku));
  return label ? [label.sku, label.label_family_sku, label.label_root_sku] : null;
}

describe("rätt etikett per sort", () => {
  it("räknar stammen som artikelnumret utan avslutande viktled", () => {
    expect(["KK-019-SKA-250G", "KK-019-SKA-LOS", "FS-001-ROK-1KG", "FS-027-HEL-12-ST", "KK-013-3HG", "VK-009-LAX-12"].map(labelStem))
      .toEqual(["KK-019-SKA", "KK-019-SKA", "FS-001-ROK", "FS-027-HEL-12", "KK-013", "VK-009-LAX-12"]);
  });
  it("Skaldjurspaté får egen etikett, Lyx-paté och Paté ligger kvar", () => {
    const rows = [product("KK-019", { name: "Paté" }),
      child("KK-019-LYX-1KG", "KK-019", { own_ingredients_text: "lax" }), child("KK-019-LYX-250G", "KK-019", { own_ingredients_text: "lax" }),
      child("KK-019-LYX-LOS", "KK-019", { name: "Lyx-paté lösvikt", own_ingredients_text: "lax", ingredients_text: "lax" }),
      child("KK-019-SKA-250G", "KK-019"), child("KK-019-SKA-LOS", "KK-019", { name: "Skaldjurspaté lösvikt" })];
    expect(labelOf(rows, "KK-019-SKA-250G")).toEqual(["KK-019-SKA-LOS", "KK-019-SKA", "KK-019"]);
    expect(labelOf(rows, "KK-019-SKA-LOS")).toEqual(["KK-019-SKA-LOS", "KK-019-SKA", "KK-019"]);
    for (const sku of ["KK-019", "KK-019-LYX-1KG", "KK-019-LYX-250G", "KK-019-LYX-LOS"]) expect(labelOf(rows, sku)).toEqual(["KK-019-LYX-LOS", "KK-019", "KK-019"]);
    expect(labelDeclarations(rows)).toHaveLength(2);
  });
  it("Rökta räkor 1kg bryts ut på kategorin, inte Räklådan", () => {
    const rows = [product("FS-001", { name: "Räklåda (15kg)", category: "Skaldjur" }), child("FS-001-ROK-1KG", "FS-001", { name: "Rökta räkor 1kg", category: "Rökta Produkter" })];
    expect(labelOf(rows, "FS-001-ROK-1KG")).toEqual(["FS-001-ROK-1KG", "FS-001-ROK", "FS-001"]);
    expect(labelOf(rows, "FS-001")).toEqual(["FS-001", "FS-001", "FS-001"]);
  });
  it("FS-027-HEL-12-ST ligger kvar på FS-027, KK-013-3HG på KK-013 och KK-006-4KG på KK-006-LOS", () => {
    const rows = [product("FS-027", { category: "Färsk Fisk" }), child("FS-027-HEL-12-ST", "FS-027", { category: "Färsk Fisk" }),
      product("KK-013"), child("KK-013-3HG", "KK-013"),
      product("KK-006"), child("KK-006-4KG", "KK-006"), child("KK-006-LOS", "KK-006")];
    expect(labelOf(rows, "FS-027-HEL-12-ST")).toEqual(["FS-027", "FS-027", "FS-027"]);
    expect(labelOf(rows, "KK-013-3HG")).toEqual(["KK-013", "KK-013", "KK-013"]);
    expect(labelOf(rows, "KK-006-4KG")).toEqual(["KK-006-LOS", "KK-006", "KK-006"]);
  });
  it("egen ingrediensförteckning räcker inte: kokta havskräftor styck ligger kvar på Havskräftor", () => {
    const rows = [product("HAVS-001", { category: "Skaldjur" }), ...["L", "M", "S", "XL"].map(s =>
      child(`HAVS-001-K-${s}-ST`, "HAVS-001", { category: "Skaldjur", own_ingredients_text: "havskräfta, salt", ingredients_text: "havskräfta, salt" }))];
    for (const s of ["L", "M", "S", "XL"]) expect(labelOf(rows, `HAVS-001-K-${s}-ST`)).toEqual(["HAVS-001", "HAVS-001", "HAVS-001"]);
    expect(labelDeclarations(rows)).toHaveLength(1);
  });
  it("sorten med familjens valda lösvikt bryts inte ut, och roten behåller sin etikett", () => {
    const rows = [product("KK-032", { category: "Rökta Produkter" }), child("KK-032-DUB", "KK-032", { name: "Varmrökt lax dubbelfilé lösvikt", category: "Rökta Produkter" })];
    expect(labelOf(rows, "KK-032")).toEqual(["KK-032-DUB", "KK-032", "KK-032"]);
    expect(labelDeclarations(rows)).toHaveLength(1);
  });
  it("pajerna: Skaldjurspaj och Västerbottenpaj lösvikt får egna etiketter, Paj behåller Laxpaj lösvikt", () => {
    const rows = [product("VK-009", { category: "Varmkök" }), ...["LAX", "SKA", "VB"].map(s => child(`VK-009-${s}-LOS`, "VK-009", { category: "Varmkök" }))];
    expect(labelOf(rows, "VK-009")).toEqual(["VK-009-LAX-LOS", "VK-009", "VK-009"]);
    expect(labelOf(rows, "VK-009-SKA-LOS")).toEqual(["VK-009-SKA-LOS", "VK-009-SKA", "VK-009"]);
    expect(labelOf(rows, "VK-009-VB-LOS")).toEqual(["VK-009-VB-LOS", "VK-009-VB", "VK-009"]);
  });
  it("utbruten lösvikt utan egen förteckning ärver inte en annan sorts förteckning", () => {
    const rows = [product("KK-019", { ingredients_text: "paté" }), child("KK-019-LYX-LOS", "KK-019", { ingredients_text: "lax, grädde", allergens: ["fisk", "mjolk"] }),
      child("KK-019-SKA-LOS", "KK-019", { ingredients_text: null, allergens: ["skaldjur"] })];
    const ska = labelDeclarations(rows).find(p => p.sku === "KK-019-SKA-LOS");
    expect(ska?.ingredients_text).toBeNull();
    expect(ska?.allergens).toEqual(["skaldjur"]);
  });
});

describe("hållbarhetstak för utbruten sort", () => {
  const dom = new JSDOM(readFileSync("public/etiketter/etiketter-makrill.html", "utf8"), { url: "http://localhost", runScripts: "dangerously" });
  const rows = [product("KK-003", { category: "Såser & Röror", shelf_life_days: 4 }), child("KK-003-LOS", "KK-003", { category: "Såser & Röror", name: "Skagenröra lösvikt", shelf_life_days: 4 }),
    child("KK-003-LYX", "KK-003", { category: "Såser & Röror", name: "Lyxskagenröra lösvikt", shelf_life_days: 10 })];
  it("KK-003-LYX bryts ut men får högst 4 dagar, även med rättning till fler dagar", () => {
    expect(labelOf(rows, "KK-003-LYX")).toEqual(["KK-003-LYX", "KK-003-LYX", "KK-003"]);
    expect(dom.window.eval('HB_TAK["KK-003"]')).toBe(4);
    dom.window.eval(`kopplaDeklarationer(${JSON.stringify(labelDeclarations(rows))})`);
    expect(dom.window.eval('hbAv(hittaEtikett("KK-003-LYX"))')).toBe(4);
    dom.window.eval('S.art["KK-003-LYX"] = { hb: 12 }');
    expect(dom.window.eval('hbAv(hittaEtikett("KK-003-LYX"))')).toBe(4);
    expect(dom.window.eval('hbAv(hittaEtikett("KK-003-LOS"))')).toBe(4);
  });
  it("det lägsta taket gäller, och varor utan tak är oförändrade", () => {
    expect(dom.window.eval('hbTak(30, { fam: "KK-006", rot: "KK-003" })')).toBe(4);
    expect(dom.window.eval('hbTak(30, { fam: "KK-003-LYX", rot: "KK-006" })')).toBe(21);
    expect(dom.window.eval('hbTak(3, { fam: "X", rot: "KK-003" })')).toBe(3);
    expect(dom.window.eval('hbTak(9, { fam: "FS-007", rot: "FS-007" })')).toBe(9);
    expect(dom.window.eval('hbTak(9, { id: "FS-010" })')).toBe(9);
  });
});
