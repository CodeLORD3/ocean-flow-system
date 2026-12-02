import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { declarationCounts, labelDeclarations, markIngredientAllergens, parseDeclarationCsv, type Declaration } from "@/lib/productDeclarations";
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
  it("tom eller okontrollerad förteckning hindrar inte intern utskrift", () => {
    const dom=new JSDOM(readFileSync("public/etiketter/etiketter-makrill.html","utf8"),{url:"http://localhost",runScripts:"dangerously"});
    dom.window.eval('F.vikt="200"');
    expect(dom.window.eval('hinder({grp:"sill",fam:"tom",id:"tom",ingr:"",deklaration:{checked_at:null}})')).toBe("");
    expect(dom.window.eval('deklarationSaknas({grp:"fisk",fam:"tom",id:"tom",ingr:""})')).toBe(false);
    dom.window.eval('P.push({grp:"sill",fam:"tom",id:"tom",namn:"Tom",erp:[],ingr:""}); valt="tom"; forbered()');
    expect(dom.window.document.querySelector("#utskrift")?.children.length).toBe(1);
    dom.window.close();
  });
  it("väljer lösvikt i stället för 1hg, 2hg, 5hg och 4kg hink utan att ändra källrader", () => {
    const rows = [product({id:"main",sku:"KK-013",name:"Senapssill"}),
      ...["1HG","2HG","5HG","4KG","LOS"].map(size => product({id:size,sku:`KK-013-${size}`,parent_product_id:"main"}))];
    const before = JSON.stringify(rows);
    expect(labelDeclarations(rows).map(p => p.sku)).toEqual(["KK-013-LOS"]);
    expect(JSON.stringify(rows)).toBe(before);
  });
  it("lösvikt utan egen förteckning ärver huvudproduktens", () => {
    const rows = [product({id:"main",sku:"KK-012",ingredients_text:"SILL, lök",allergens:["fisk"]}),product({id:"los",sku:"KK-012-LOS",parent_product_id:"main"})];
    const [p] = labelDeclarations(rows);
    expect(p.sku).toBe("KK-012-LOS");
    expect(p.ingredients_text).toBe("SILL, lök");
    expect(p.allergens).toEqual(["fisk"]);
  });
  it("väljer huvudprodukten när lösvikt saknas även för såser", () => {
    const rows = [product({id:"main",sku:"KK-007",category:"Såser, Röror & Sylt"}),product({id:"child",sku:"KK-007-4KG",parent_product_id:"main"})];
    expect(labelDeclarations(rows).map(p => p.sku)).toEqual(["KK-007"]);
  });
  it("behåller den valda produktens effektiva förteckning och allergener från befintligt arv", () => {
    const rows = [product({id:"main",sku:"KK-013",ingredients_text:"Förälderns recept",allergens:["fisk"]}),
      product({id:"loose",sku:"KK-013-LOS",parent_product_id:"main",ingredients_text:"Eget recept",allergens:["fisk","senap"],effective_source:"recept"})];
    expect(labelDeclarations(rows)[0]).toMatchObject({ingredients_text:"Eget recept",allergens:["fisk","senap"],effective_source:"recept"});
    rows[1] = product({...rows[1],ingredients_text:"Förälderns recept",allergens:["fisk"],effective_source:"arv från förälder"});
    expect(labelDeclarations(rows)[0]).toMatchObject({ingredients_text:"Förälderns recept",allergens:["fisk"],effective_source:"arv från förälder"});
  });
  it("döljer bara viktvarianter, inte kokta eller filéade produktformer", () => {
    const rows = [product({id:"raw",sku:"HAVS-001"}),product({id:"cooked",sku:"HAVS-001-K-L",parent_product_id:"raw"})];
    expect(labelDeclarations(rows).map(p=>p.sku)).toEqual(["HAVS-001","HAVS-001-K-L"]);
  });
  it("använder huvudprodukten även när bara viktvarianten är aktiv och lösvikt saknas", () => {
    const rows = [product({id:"main",sku:"KK-039",active:false}),product({id:"pack",sku:"KK-039-1KG",parent_product_id:"main"})];
    expect(labelDeclarations(rows).map(p=>p.sku)).toEqual(["KK-039"]);
  });
  it("alla etiketter använder enbart manuell gramvikt och börjar om tomt efter utskrift", () => {
    const dom=new JSDOM(readFileSync("public/etiketter/etiketter-makrill.html","utf8"),{url:"http://localhost",runScripts:"dangerously"});
    expect(dom.window.eval('synligaProdukter().every(p=>p.vikt===null)')).toBe(true);
    expect(dom.window.eval('nollstall(P.find(p=>p.id==="VK-002")); F.vikt')).toBe("");
    dom.window.eval('F.vikt="275"');
    expect(dom.window.eval('val().vikt')).toBe(275);
    expect(dom.window.eval('P.find(p=>p.id==="VK-002").vikt')).toBe(400);
    dom.window.dispatchEvent(new dom.window.Event("afterprint"));
    expect(dom.window.eval('F.vikt')).toBe("");
    expect(dom.window.eval('F.vikter')).toBe("");
    dom.window.close();
  });
});