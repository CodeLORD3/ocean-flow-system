import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";

const html = readFileSync("public/etiketter/etiketter-makrill.html", "utf8");
type Msg = { kanal: string; id: number; typ: string; tabell?: string; rader?: { key?: string; value?: Record<string, unknown> }[] };
const vanta = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Kör hela verktyget i en ram med namnet "etiketter-inbyggd", med en värdsida som fångar anropen. */
function inbyggd() {
  const dom = new JSDOM('<!doctype html><body><iframe name="etiketter-inbyggd"></iframe></body>', { runScripts: "dangerously", url: "https://makrilltrade.com/etiketter", pretendToBeVisual: true });
  const vard = dom.window as unknown as Window & { postMessage: unknown };
  const ram = vard.document.querySelector("iframe")!.contentWindow as Window & { MessageEvent: typeof MessageEvent };
  const anrop: Msg[] = [];
  vard.postMessage = (m: Msg) => { if (m && m.kanal === "etiketter") anrop.push(m); };
  ram.name = "etiketter-inbyggd";
  ram.document.open(); ram.document.write(html); ram.document.close();
  const svara = (m: Msg, data: unknown) => ram.dispatchEvent(new ram.MessageEvent("message", { data: { kanal: "etiketter", svarPa: m.id, ok: true, data }, source: vard }));
  const el = <T extends HTMLElement>(q: string) => ram.document.querySelector(q) as T;
  const bytFormat = (v: string) => { const f = el<HTMLSelectElement>("#format"); f.value = v; f.dispatchEvent(new (ram as unknown as { Event: typeof Event }).Event("change", { bubbles: true })); };
  const foretag = () => anrop.filter(m => m.typ === "upsert" && m.tabell === "settings").flatMap(m => m.rader || []).filter(r => r.key === "foretag");
  /** Besvarar allt utom "hamta", så att kön av sparningar kan gå vidare. */
  const svaraOvrigt = () => anrop.filter(m => m.typ !== "hamta" && !(m as Msg & { klar?: boolean }).klar).forEach(m => { (m as Msg & { klar?: boolean }).klar = true; svara(m, null); });
  const hamta = () => anrop.find(m => m.typ === "hamta")!;
  return { dom, ram, anrop, svara, el, bytFormat, foretag, svaraOvrigt, hamta };
}
const svar = { user: null, declarations: [], family_edits: [], article_edits: [], settings: [{ key: "foretag", value: { nr: "6742", fork: "EU", ejMarke: true, undantagNV: true } }] };
const REGLAGE = ["#nr", "#format", "#enhetformat", "#fork", "#ejm", "#unv"];

describe("Etiketter inbyggt: inget sparas före laddning", () => {
  it("fyller rutan ur databasen efter laddning och sparar de laddade värdena vid byte av format", async () => {
    const t = inbyggd();
    expect(t.hamta()).toBeTruthy();
    t.svara(t.hamta(), svar);
    await vanta(20);
    expect(t.el<HTMLInputElement>("#ejm").checked).toBe(true);
    expect(t.el<HTMLInputElement>("#unv").checked).toBe(true);
    expect(t.el<HTMLInputElement>("#nr").value).toBe("6742");
    expect(t.el<HTMLSelectElement>("#fork").value).toBe("EU");
    for (const q of REGLAGE) expect(t.el<HTMLInputElement>(q).disabled, q).toBe(false);
    t.bytFormat("brother-102x105");
    await vanta(700); t.svaraOvrigt(); await vanta(20);
    const rader = t.foretag();
    expect(rader).toHaveLength(1);
    expect(rader[0].value).toMatchObject({ nr: "6742", fork: "EU", format: "brother-102x105", ejMarke: true, undantagNV: true });
    t.dom.window.close();
  });

  it("sparar ingenting när formatet byts innan svaret på hamta har kommit", async () => {
    const t = inbyggd();
    for (const q of REGLAGE) expect(t.el<HTMLInputElement>(q).disabled, q).toBe(true);
    t.bytFormat("brother-102x105");
    await vanta(700); t.svaraOvrigt(); await vanta(20);
    expect(t.foretag()).toHaveLength(0);
    expect(t.anrop.filter(m => m.typ === "upsert" || m.typ === "radera")).toHaveLength(0);
    expect(t.el<HTMLSelectElement>("#format").disabled).toBe(true);
    t.svara(t.hamta(), svar);
    await vanta(700); t.svaraOvrigt(); await vanta(700); t.svaraOvrigt(); await vanta(20);
    expect(t.foretag()).toHaveLength(0);
    expect(t.el<HTMLInputElement>("#ejm").checked).toBe(true);
    expect(t.el<HTMLInputElement>("#unv").checked).toBe(true);
    expect(t.el<HTMLSelectElement>("#format").disabled).toBe(false);
    t.dom.window.close();
  });

  it("sparar ingenting när hamta misslyckas", async () => {
    const t = inbyggd();
    t.bytFormat("brother-102x105");
    const m = t.hamta();
    t.ram.dispatchEvent(new t.ram.MessageEvent("message", { data: { kanal: "etiketter", svarPa: m.id, ok: false, fel: "Nekad." }, source: t.dom.window as unknown as Window }));
    await vanta(700);
    expect(t.ram.document.body.textContent).toContain("kunde inte hämta sparade uppgifter");
    expect(t.anrop.filter(x => x.typ === "upsert" || x.typ === "radera")).toHaveLength(0);
    t.dom.window.close();
  });
});
