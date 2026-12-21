import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { labelDeviceFormat, labelOrder, labelOrderId } from "@/pages/Etiketter";

const html = readFileSync("public/etiketter/etiketter-makrill.html", "utf8");
const between = (from: string, to: string) => html.slice(html.indexOf(from), html.indexOf(to));
const heltal = html.split("\n").find(line => line.startsWith("const heltal ="))!;
const rules = between("/* ---------- Ursprungsregler", "/* ---------- Hela ordern: panelen");

type Api = {
  orderVikt: (rad: Record<string, unknown>) => number | null;
  orderAntal: (rad: Record<string, unknown>) => { antal: number; kalla: string };
  klumpAv: (rad: Record<string, unknown>, namn: string, order: Record<string, unknown>) => { rad: string; till: string };
  orderRadHinder: (p: Record<string, unknown> | null, r: Record<string, unknown>) => string;
  orderAnnanArtikel: (radSku: string | null, etikettId: string) => boolean;
};
function api(): Api {
  const context: Record<string, unknown> = {};
  runInNewContext(`${heltal}
    const kraverParti = p => !!p && !!p.art && (p.grp === "fisk" || p.grp === "skaldjur");
    const vild = (p, metod) => (p.grp === "fisk" || p.grp === "skaldjur") && metod !== "Odlad";
    const sotvattenOk = omrade => /[,(]/.test(String(omrade));
    const ursprDel = p => p.d || { metod: "Fångad", omrade: "" };
    ${rules}
    Object.assign(this, { orderVikt, orderAntal, klumpAv, orderRadHinder, orderAnnanArtikel });`, context);
  return context as unknown as Api;
}
const rad = (over: Record<string, unknown>) => ({ rad_id: "r", sku: "SI-001-3HG", namn: "Senapssill 3hg burk", enhet: "st", bestallt: 93, packat: 0, vikt_per_st_kg: 0.3, status: "Ny", ...over });

describe("Skrivare på den här datorn", () => {
  it("tillåter bara tomt val och Brother QL-800", () => {
    expect(labelDeviceFormat("")).toBe("");
    expect(labelDeviceFormat("brother-ql800-62x100")).toBe("brother-ql800-62x100");
    for (const bad of ["dymo-104x159", "brother-102x105", "zebra-102x182", null, undefined, 1, "Brother-QL800-62x100"]) expect(() => labelDeviceFormat(bad)).toThrow("Otillåtet format");
  });
  it("har formatet exakt 62 × 100 mm och erbjuder det aldrig som gemensam inställning", () => {
    expect(html).toContain('"brother-ql800-62x100": { b: 62, h: 100, namn: "Brother QL-800, 62 mm löpande rulle (DK-22205), 62 × 100 mm", skrivare: "Brother QL-800" }');
    const global = html.slice(html.indexOf('<select id="format">'), html.indexOf('<label for="enhetformat">'));
    expect(global).not.toContain("ql800");
    expect(html).toContain('<select id="enhetformat"><option value="">Samma som ovan (Zebra ZD421)</option><option value="brother-ql800-62x100">Brother QL-800, 62 mm rulle (DK-22205)</option></select>');
    // Det som sparas i label_settings "foretag" bygger på S.format, aldrig på datorns val.
    expect(html).toContain('value: { nr: S.nr, format: S.format, fork: S.fork');
    expect(html).toContain('if (!GLOBALA_FORMAT.includes(S.format)) S.format = "dymo-104x159";');
  });
  it("erbjuder Zebra 102 × 182 mm som gemensamt format med exakta mått", () => {
    const select = between('<select id="format">', '<label for="enhetformat">');
    expect(select).toContain('<option value="zebra-102x182">102 × 182 mm</option>');
    const context: Record<string, unknown> = {};
    runInNewContext(`${between("const FORMAT =", 'let ENHET = "";')}
      Object.assign(this, { FORMAT, GLOBALA_FORMAT });`, context);
    expect((context.FORMAT as Record<string, unknown>)["zebra-102x182"]).toEqual({ b: 102, h: 182, namn: "102 × 182 mm", skrivare: "Zebra ZD421" });
    expect(context.GLOBALA_FORMAT).toEqual(["dymo-104x159", "brother-102x105", "zebra-102x182"]);
  });
  it("använder inget som Chrome 103 saknar i verktyget", () => {
    for (const nytt of [":has(", "@container", "findLast", "structuredClone", ".at(-"]) expect(html).not.toContain(nytt);
  });
});

describe("Hela ordern till etikettverktyget", () => {
  const order = {
    id: "015ca024-0760-43ff-a40d-5badd82135b5", order_week: "50", desired_delivery_date: "2026-12-18", stores: { name: "Fiskskaldjur Zollikon" },
    shop_order_lines: [
      { id: "l3", unit: null, quantity_ordered: 2, quantity_delivered: null, status: "Ny", products: { sku: "KK-010-4KG", name: "Aioli 4kg hink", unit: "st", category: "Såser & Röror", weight_per_piece: 4 } },
      { id: "l1", unit: "kg", quantity_ordered: 60, quantity_delivered: 80, status: "Packad", products: { sku: "KK-003", name: "Skagenröra", unit: "kg", category: "Såser & Röror", weight_per_piece: null } },
      { id: "l2", unit: null, quantity_ordered: "5", quantity_delivered: "", status: "Ej tillgänglig", products: { sku: "FS-007-K-HEL", name: "Krabba Hel Svensk", unit: null, category: "Skaldjur", weight_per_piece: "0.8" } },
    ],
  };
  it("mappar butik, vecka, leveransdatum och radfält i packsedelns ordning", () => {
    const result = labelOrder(order);
    expect(result).toMatchObject({ id: order.id, butik: "Fiskskaldjur Zollikon", vecka: "V51", leveransdatum: "2026-12-18" });
    expect(result.rader.map(r => r.namn)).toEqual(["Krabba Hel Svensk", "Aioli 4kg hink", "Skagenröra"]);
    expect(result.rader[0]).toEqual({ rad_id: "l2", sku: "FS-007-K-HEL", namn: "Krabba Hel Svensk", enhet: "kg", bestallt: 5, packat: 0, vikt_per_st_kg: 0.8, status: "Ej tillgänglig" });
    expect(result.rader[1]).toMatchObject({ enhet: "st", bestallt: 2, packat: 0, vikt_per_st_kg: 4 });
    expect(result.rader[2]).toMatchObject({ enhet: "kg", bestallt: 60, packat: 80, vikt_per_st_kg: null });
    expect(JSON.stringify(result)).not.toMatch(/price|pris/i);
  });
  it("godtar bara ett riktigt order-id i adressen", () => {
    expect(labelOrderId("015CA024-0760-43ff-a40d-5badd82135b5")).toBe(order.id);
    for (const bad of [null, "", "abc", `${order.id}x`, "------------------------------------"]) expect(labelOrderId(bad)).toBeNull();
  });
  it("ger bara grossistens packsedel knappen för hela ordern", () => {
    expect(readFileSync("src/pages/WholesaleOrders.tsx", "utf8")).toContain("onLabels=");
    expect(readFileSync("src/pages/Orders.tsx", "utf8")).not.toContain("onLabels");
  });
});

describe("Hela ordern: förifylld vikt, klumprader och hinder", () => {
  const { orderVikt, orderAntal, klumpAv, orderRadHinder, orderAnnanArtikel } = api();
  it("förifyller vikten enligt beställningens regler och inget annat", () => {
    expect(orderVikt(rad({}))).toBe(27900);
    expect(orderVikt(rad({ sku: "SI-001-2HG", bestallt: 110, vikt_per_st_kg: 0.2 }))).toBe(22000);
    expect(orderVikt(rad({ sku: "KK-003", enhet: "kg", bestallt: 60, packat: 80, vikt_per_st_kg: null }))).toBe(80000);
    expect(orderVikt(rad({ sku: "KK-010-4KG", bestallt: 2, vikt_per_st_kg: 4 }))).toBe(8000);
    expect(orderVikt(rad({ sku: "ROM-1-100G", bestallt: 3, vikt_per_st_kg: 0.1 }))).toBe(300);
    // Styck utan viktstorlek i artikelnumret, eller utan styckvikt, ska vägas.
    expect(orderVikt(rad({ sku: "FS-010-KS", bestallt: 4, vikt_per_st_kg: 0.5 }))).toBeNull();
    expect(orderVikt(rad({ sku: "VK-001", bestallt: 4, vikt_per_st_kg: null }))).toBeNull();
    expect(orderVikt(rad({ sku: "ROM-1-100G", bestallt: 3, vikt_per_st_kg: 0 }))).toBeNull();
    expect(orderVikt(rad({ enhet: "frp" }))).toBeNull();
  });
  it("räknar packat före beställt", () => {
    expect(orderAntal(rad({ packat: 0 }))).toEqual({ antal: 93, kalla: "beställt" });
    expect(orderAntal(rad({ packat: 90 }))).toEqual({ antal: 90, kalla: "packat" });
  });
  it("bygger klumpraderna och utelämnar namnet för kilovara med samma namn", () => {
    const o = { butik: "Fiskskaldjur Zollikon", vecka: "V51" };
    expect(klumpAv(rad({}), "Senapssill", o)).toEqual({ rad: "Senapssill 3hg burk, 93 st", till: "Till Fiskskaldjur Zollikon, order V51" });
    expect(klumpAv(rad({ enhet: "kg", namn: "Skagenröra" }), "Skagenröra", o).rad).toBe("");
    expect(klumpAv(rad({ enhet: "kg", namn: "Skagenröra lösvikt" }), "Skagenröra", o).rad).toBe("Skagenröra lösvikt");
  });
  it("utelämnar namnet även när etiketten heter orderradens namn följt av lösvikt", () => {
    const o = { butik: "Fiskskaldjur Zollikon", vecka: "V51" };
    expect(klumpAv(rad({ enhet: "kg", namn: "Skagenröra" }), "Skagenröra lösvikt", o).rad).toBe("");
    expect(klumpAv(rad({ enhet: "kg", namn: "Skagenröra" }), "Lyxskagenröra lösvikt", o).rad).toBe("Skagenröra");
    expect(klumpAv(rad({ enhet: "st", namn: "Aioli 4kg hink", bestallt: 2 }), "Aioli 4kg hink lösvikt", o).rad).toBe("Aioli 4kg hink, 2 st");
  });
  it("känner igen en etikett för en annan artikel än orderraden", () => {
    for (const [radSku, etikett] of [["KK-013-3HG", "KK-013"], ["KK-006-4KG", "KK-006-LOS"], ["FS-012-10KG", "FS-012-KG"], ["KK-029", "KK-029-KG"]]) expect(orderAnnanArtikel(radSku, etikett)).toBe(false);
    for (const [radSku, etikett] of [["KK-019-SKA-250G", "KK-019-LYX-LOS"], ["FS-001-ROK-1KG", "FS-001"], ["FS-027-HEL-12-ST", "FS-027"]]) expect(orderAnnanArtikel(radSku, etikett)).toBe(true);
    // Viktledet tas bara bort en gång.
    expect(orderAnnanArtikel("KK-013-3HG-LOS", "KK-013")).toBe(true);
  });
  it("förkryssar aldrig en annan artikel, men Markera alla tar alla rader med etikett", () => {
    expect(html).toContain('ta: !!p && !annan && rad.status !== "Ej tillgänglig"');
    expect(html).toContain('r.ta = e.target.id === "o-alla" && !!r.p;');
    expect(html).toContain('<span class="partivarn">Annan artikel än orderraden. Kontrollera innan du kryssar i.</span>');
  });
  it("hindrar rader utan etikett, vikt, parti eller bekräftelse", () => {
    const sas = { id: "KK-010", grp: "sas" }, fisk = { id: "FS-001-RYG", grp: "fisk", art: "Torsk" };
    const r = (over: Record<string, unknown>) => ({ vikt: "8000", antalEt: "1", L: null, bekr: false, ...over });
    expect(orderRadHinder(null, r({}))).toBe("Ingen etikett i registret.");
    expect(orderRadHinder(sas, r({}))).toBe("");
    for (const vikt of ["", "abc", "0", "2000001"]) expect(orderRadHinder(sas, r({ vikt }))).toBe("Fyll i vikt i gram.");
    expect(orderRadHinder(sas, r({ vikt: "2000000" }))).toBe("");
    expect(orderRadHinder(fisk, r({}))).toBe("Välj parti.");
    expect(orderRadHinder(fisk, r({ L: { metod: "Fångad", stopp: "Redskap saknas på partiet." } }))).toBe("Redskap saknas på partiet.");
    expect(orderRadHinder(fisk, r({ L: { metod: "Fångad", stopp: null } }))).toBe("Bekräfta partiet.");
    expect(orderRadHinder(fisk, r({ L: { metod: "Fångad", stopp: null }, bekr: true }))).toBe("");
    // Odlad: redskap krävs inte, så partiets stopp utan redskap gäller.
    expect(orderRadHinder(fisk, r({ L: { metod: "Odlad", stopp: "Redskap saknas.", stoppUtanRedskap: null }, bekr: true }))).toBe("");
  });
  it("skickar gravat utan fullständigt ursprung till vanliga etikettsidan", () => {
    const r = { vikt: "500", antalEt: "1", L: null, bekr: false };
    expect(orderRadHinder({ id: "G-1", grp: "gravat", art: "Lax", d: { metod: "Odlad", omrade: "" } }, r)).toBe("Skriv ut raden från vanliga etikettsidan.");
    expect(orderRadHinder({ id: "G-1", grp: "gravat", art: "Lax", d: { metod: "Odlad", omrade: "Norge" } }, r)).toBe("");
  });
});
