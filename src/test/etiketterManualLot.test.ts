import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const html = readFileSync("public/etiketter/etiketter-makrill.html", "utf8");
const source = html.slice(html.indexOf("let valt = null"), html.indexOf("/* Vikter i gram"));

function model(required = false) {
  const requests: unknown[] = [];
  const context = {
    INBYGGD: true,
    selected: { id: "KK-014", grp: required ? "fisk" : "sill", art: "Sill", latin: "Clupea harengus" },
    BRO: { partier: async (request: unknown) => { requests.push(request); return []; } },
    $: () => null,
    vild: () => true,
    requests,
  };
  runInNewContext(`${source}
    function valtP() { return selected; }
    valt = selected.id;
    F = { lot: "", vikt: "512", pack: "2026-12-08", omrade: "Manuellt område", omrok: true };
    this.choose = L => { VALDPARTI = L; lasFranParti(selected); return { ...F, lotId: lotAv()?.id, qr: lotAv()?.qr }; };
    this.search = () => sokPartier(false);
    this.required = () => kraverParti(selected);
  `, context);
  return context as typeof context & {
    choose: (lot: Record<string, unknown>) => Record<string, unknown>;
    search: () => void;
    required: () => boolean;
  };
}

describe("Partival för etiketter med manuellt batchfält", () => {
  it("markerar utebliven inleverans även när andra varor finns i lagret", () => {
    const state = { INBYGGD: true, result: [] as boolean[] };
    runInNewContext(`${source}
      result = [harInlevereradProdukt({id:'TORSK'}, []),
        harInlevereradProdukt({id:'TORSK'}, [{sku:'LAX', sammaArt:false}]),
        harInlevereradProdukt({id:'TORSK', alias:['TORSK-FILE']}, [{sku:'TORSK-FILE'}]),
        harInlevereradProdukt({id:'TORSK'}, [{sku:'TORSK-HEL', sammaArt:true}])];`, state);
    expect(Array.from(state.result)).toEqual([false, false, true, true]);
  });
  it("behåller numeriskt meddelande-id när ett parti hämtas", () => {
    const messages: Record<string, unknown>[] = [];
    const send = html.slice(html.indexOf("  const anropa ="), html.indexOf('  window.addEventListener("message"'));
    const method = html.match(/parti\(id\) \{[^\n]+\}/)?.[0];
    if (!method) throw new Error("Partihämtningen saknas");
    runInNewContext(`let nr = 0; const vantar = {}; ${send} const bridge = { ${method} }; bridge.parti("a080d0d8-0dad-4caa-96f9-695676080995");`, {
      window: { parent: { postMessage: (message: Record<string, unknown>) => messages.push(message) } },
      setTimeout: () => 0,
    });
    expect(messages).toEqual([{ kanal: "etiketter", id: 1, typ: "parti", lot_id: "a080d0d8-0dad-4caa-96f9-695676080995" }]);
  });
  it("fyller batch och QR från valt inkommet parti utan att ändra gramvikt eller datum", () => {
    const result = model().choose({ id: "parti-1", nr: "IL-2026-0123", qr: { bild: "qr" } });
    expect(result).toMatchObject({ lot: "IL-2026-0123", lotId: "parti-1", qr: { bild: "qr" }, vikt: "512", pack: "2026-12-08" });
  });
  it("söker partier även för sill med manuellt batchfält", () => {
    const state = model();
    state.search();
    expect(state.requests).toEqual([{ q: "", latin: "Clupea harengus", art: "Sill", skus: ["KK-014"] }]);
  });
  it("gör inte frivilliga partival obligatoriska och behåller manuella ursprungsuppgifter", () => {
    const state = model();
    expect(state.required()).toBe(false);
    expect(state.choose({ nr: "IL-2026-0123", omrade: "Nordsjön" })).toMatchObject({ omrade: "Manuellt område", omrok: true });
  });
  it("behåller låst ursprung och krav på ny bekräftelse för fisk", () => {
    const state = model(true);
    expect(state.required()).toBe(true);
    expect(state.choose({ nr: "IL-2026-0123", metod: "Fångad", omrade: "Nordsjön", redskap: "Trålar" })).toMatchObject({ lot: "IL-2026-0123", omrade: "Nordsjön", redskap: "Trålar", omrok: false });
  });
  it("förväljer enda partiet för artikeln, men gissar inte mellan flera partier", async () => {
    for (const count of [1, 2]) {
      const picked: string[] = [];
      const context = { INBYGGD: true, $: () => null,
        BRO: { partier: async () => Array.from({ length: count }, (_, i) => ({ id: `lot-${i}`, sku: "KK-014" })) },
        picked };
      runInNewContext(`${source}
        const valtP = () => ({ id: 'KK-014' });
        valjParti = id => picked.push(id);
        sokPartier(false);`, context);
      await new Promise(resolve => setTimeout(resolve, 0));
      expect(picked).toEqual(count === 1 ? ["lot-0"] : []);
    }
  });
});