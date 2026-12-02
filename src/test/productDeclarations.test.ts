import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { declarationCounts, markIngredientAllergens, parseDeclarationCsv, type Declaration } from "@/lib/productDeclarations";
import { RECIPE_DECLARATIONS, mappedRecipeRows } from "@/lib/recipeDeclarations";

const product = (overrides: Partial<Declaration>): Declaration => ({ id: "p", sku: "A", name: "Vara", category: "Sillar", active: true, ingredients_text: null, declaration_not_required: false, ...overrides } as Declaration);
describe("produktdeklarationer", () => {
  it("bevarar receptets ordning och framhäver deklarerade allergener i versaler", () => {
    const r = RECIPE_DECLARATIONS[0];
    expect(markIngredientAllergens(r.text,r.allergens)).toBe("Inlagd *SILL* (*FISK*), majonnäs (*ÄGG*), *SENAP*, socker, dill, salt, vitpeppar.");
  });
  it("har alla 13 angivna recept, flaggar de sju ofullständiga och saknar inte information vid import", () => {
    expect(RECIPE_DECLARATIONS).toHaveLength(13);
    expect(RECIPE_DECLARATIONS.filter(r=>r.missing).map(r=>r.name)).toEqual(["Senapssill","Torslandasill","Smögensill","Västerbottensill","Gubbröra","Specialsill","Branteviksill"]);
    expect(mappedRecipeRows().find(r=>r.sku==="KK-013")?.ingredients_source).toBe("recept");
  });
  it("CSV med 3 rader behåller befintlig förteckning och avvisar okänt artikelnummer", () => {
    const csv='sku,ingredients_text,allergens,ingredients_source\nA,"sill, salt",FISK,recept\nB,"ägg, salt",ÄGG,leverantorsspec\nC,salt,Inga,manuell';
    const diff=parseDeclarationCsv(csv,[product({sku:"A",ingredients_text:"Befintlig text"}),product({sku:"B"})]);
    expect(diff.map(d=>d.status)).toEqual(["bevarad","importeras","saknas"]);
    expect(diff[0].before).toBe("Befintlig text");
    expect(diff[1].row.allergens).toEqual(["agg"]);
  });
  it("undantagna och inaktiva varor försvinner ur kategoriernas saknat-lista", () => {
    expect(declarationCounts([product({}),product({declaration_not_required:true}),product({active:false}),product({ingredients_text:"salt"})])).toEqual([["Sillar",1]]);
  });
  it("tom förteckning stoppas även om utskrift försöks direkt; enkla fisketiketter påverkas inte", () => {
    const dom=new JSDOM(readFileSync("public/etiketter/etiketter-makrill.html","utf8"),{url:"http://localhost",runScripts:"dangerously"});
    expect(dom.window.eval('hinder({grp:"sill",fam:"tom",id:"tom",vikt:200,ingr:""})')).toContain("Ingrediensförteckning saknas");
    expect(dom.window.eval('deklarationSaknas({grp:"fisk",fam:"tom",id:"tom",ingr:""})')).toBe(false);
    dom.window.eval('P.push({grp:"sill",fam:"tom",id:"tom",namn:"Tom",vikt:200,erp:[],ingr:""}); valt="tom"; forbered()');
    expect(dom.window.document.querySelector("#utskrift")?.children.length).toBe(0);
    dom.window.close();
  });
});