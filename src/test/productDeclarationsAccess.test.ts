import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

const url = process.env.DECLARATION_TEST_URL;
const key = process.env.DECLARATION_TEST_KEY;
const token = process.env.DECLARATION_TEST_TOKEN;
const enabled = Boolean(url && key && token);

describe.skipIf(!enabled)("innehållsdeklaration – verkliga åtkomst- och datakontroller utan ändringar", () => {
  function client() {
    if (!url || !key || !token) throw new Error("Testinloggning saknas");
    return createClient(url, key, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  }
  it("bevarar importerad Senapssill och alla befintliga allergener", async () => {
    const { data,error }=await client().from("products").select("ingredients_text,ingredients_source,sub_ingredients_missing,allergens").eq("sku","KK-013").single();
    expect(error).toBeNull();
    expect(data?.ingredients_text).toBe("Inlagd sill (FISK), majonnäs (ÄGG), SENAP, socker, dill, salt, vitpeppar.");
    expect(data?.ingredients_source).toBe("recept");
    expect(data?.sub_ingredients_missing).toBe(true);
    expect(data?.allergens).toEqual(["agg","fisk","senap","sulfit"]);
  });
  it("varianten ärver ingredienser med uttrycklig arvkälla utan att fylla över eget fält", async () => {
    const { data,error }=await client().from("effective_product_declarations").select("ingredients_text,own_ingredients_text,effective_source,inherited_from").eq("sku","KK-013-1HG").single();
    expect(error).toBeNull();
    expect(data?.own_ingredients_text).toBeNull();
    expect(data?.ingredients_text).toBe("Inlagd sill (FISK), majonnäs (ÄGG), SENAP, socker, dill, salt, vitpeppar.");
    expect(data?.effective_source).toBe("arv från förälder");
    expect(data?.inherited_from).toBeTruthy();
  });
  it("databasen stoppar allergenändring utan ingrediensändring eller manuell bekräftelse", async () => {
    const { error }=await client().from("products").update({allergens:["fisk","senap","sulfit"]}).eq("sku","KK-013");
    expect(error?.message).toContain("bekräfta allergenerna manuellt");
  });
  it("ofullständig ingrediensförteckning kan inte markeras kontrollerad", async () => {
    const { error }=await client().from("products").update({ingredients_checked_at:new Date().toISOString()}).eq("sku","KK-013");
    expect(error?.message).toContain("Underingredienser saknas");
  });
  it("servern bevarar ifylld förteckning även om importen skickar en ersättare", async () => {
    const { data,error }=await client().rpc("import_product_declarations",{p_rows:[{sku:"KK-013",ingredients_text:"FÅR INTE ERSÄTTA",ingredients_source:"manuell",allergens:[]}]});
    expect(error).toBeNull();
    expect(data).toEqual([{sku:"KK-013",status:"bevarad"}]);
  });
  it("loggar allergentillägget med före, efter, källa och bevarat fullständigt namn", async () => {
    const db=client();
    const {data:p}=await db.from("products").select("id").eq("sku","KK-013").single();
    if(!p) throw new Error("Senapssill saknas");
    const {data,error}=await db.from("product_declaration_changes").select("old_value,new_value,source,changed_by,changed_by_name,changed_at").eq("product_id",p.id).eq("field","allergens").single();
    expect(error).toBeNull();
    expect(data?.old_value).toEqual(["fisk","senap","sulfit"]);
    expect(data?.new_value).toEqual(["agg","fisk","senap","sulfit"]);
    expect(data?.source).toBe("recept");
    expect(data?.changed_by_name).toBe("Test Innehållsdeklaration");
    expect(data?.changed_by).toBeTruthy();
    expect(Date.parse(data?.changed_at ?? "")).toBeGreaterThan(0);
  });
});