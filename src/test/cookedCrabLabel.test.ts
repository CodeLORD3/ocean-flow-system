import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";

const html = readFileSync("public/etiketter/etiketter-makrill.html", "utf8");
const open = () => new JSDOM(html, { url: "http://localhost/etiketter", runScripts: "dangerously" });

describe("kokt krabba och befintliga krabbklor", () => {
  it("hel krabba använder Cancer pagurus och samma kokta produktgrupp", () => {
    const dom = open();
    expect(dom.window.eval('P.find(p => p.id === "FS-007-K-HEL").latin')).toBe("Cancer pagurus");
    expect(dom.window.eval('P.find(p => p.id === "FS-007-K-HEL").grp')).toBe("skaldjur");
    dom.window.close();
  });
  it("hel krabba har fyra dagars hållbarhet", () => {
    const dom = open();
    expect(dom.window.eval('hbAv(P.find(p => p.id === "FS-007-K-HEL"))')).toBe(4);
    dom.window.close();
  });
  it("samtliga befintliga klostorlekar har fyra dagars hållbarhet och rätt art", () => {
    const dom = open();
    for (const size of ["XL", "L", "M", "S"]) {
      expect(dom.window.eval(`hbAv(P.find(p => p.id === "FS-007-K-${size}"))`)).toBe(4);
      expect(dom.window.eval(`P.find(p => p.id === "FS-007-K-${size}").latin`)).toBe("Cancer pagurus");
    }
    dom.window.close();
  });
  it("förifyller dagens datum, men det valda kokdatumet styr bäst före även över månadsskiftet", () => {
    const dom = open();
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    expect(dom.window.eval('nollstall(P.find(p => p.id === "FS-007-K-HEL")); F.pack')).toBe(iso);
    expect(dom.window.eval('F.pack = "2026-12-02"; etikett(P.find(p => p.id === "FS-007-K-HEL"), val()).querySelector(".datum b").textContent')).toBe("06.12.2026");
    expect(dom.window.eval('F.pack = "2026-12-30"; etikett(P.find(p => p.id === "FS-007-K-HEL"), val()).querySelector(".datum b").textContent')).toBe("03.01.2027");
    dom.window.close();
  });
  it("kokta havskräftor och hummer följer tillfälliga taket 4 dagar (regel A, 2026-12-11)", () => {
    const dom = open();
    expect(dom.window.eval('hbAv(P.find(p => p.id === "HAVS-001-K-XL"))')).toBe(4);
    expect(dom.window.eval('hbAv(P.find(p => p.id === "FS-010-KS"))')).toBe(4);
    dom.window.close();
  });
  it("kokta havskräftstjärtar är Nephrops norvegicus med 4 dagars bäst före", () => {
    const dom = open();
    const p = 'P.find(p => p.id === "HAVS-001-K-STJ")';
    expect(dom.window.eval(p + ".latin")).toBe("Nephrops norvegicus");
    expect(dom.window.eval(p + ".grp")).toBe("skaldjur");
    expect(dom.window.eval("hbAv(" + p + ")")).toBe(4);
  });
});
