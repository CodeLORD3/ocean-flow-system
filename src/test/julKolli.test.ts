import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { JUL_KOLLI_CSS, JUL_KOLLI_LOGO, JUL_KOLLI_MOTTAGARE, JUL_KOLLI_ORDERRAD, JUL_KOLLI_RADER, julKolliSidor, kolliVardeTomt } from "@/lib/julKolli";
import { canAccessRoute } from "@/lib/pageAccess";

describe("Kollietiketter svenska varor", () => {
  const html = julKolliSidor(JUL_KOLLI_RADER, JUL_KOLLI_MOTTAGARE, JUL_KOLLI_ORDERRAD);

  it("har 43 rader och ger 43 sidor à 62 × 100 mm", () => {
    expect(JUL_KOLLI_RADER).toHaveLength(43);
    expect(html.match(/<section class="sida">/g)).toHaveLength(43);
    expect(JUL_KOLLI_CSS).toContain("@page { size: 62mm 100mm; margin: 0 }");
    expect(html).toContain("Rad 1 av 43");
    expect(html).toContain("Rad 43 av 43");
  });

  it("märker kyl och torr och räknar bara valda rader", () => {
    expect(html.match(/KYLVARA/g)).toHaveLength(26);
    expect(html.match(/TORRVARA/g)).toHaveLength(17);
    const tva = julKolliSidor(JUL_KOLLI_RADER.slice(0, 2), "A <b>", "O");
    expect(tva).toContain("Rad 2 av 2");
    expect(tva).toContain("Till A &lt;b&gt;");
  });

  it("tomt värde eller streck ger skrivlinje", () => {
    expect(kolliVardeTomt("")).toBe(true);
    expect(kolliVardeTomt("–")).toBe(true);
    expect(kolliVardeTomt("4,0 kg")).toBe(false);
    // Hushållsost (2) + tre rader med streck i vikt
    expect(html.match(/class="skriv"/g)).toHaveLength(5);
  });

  it("använder etiketternas logotyp och samma åtkomst som /jul", () => {
    expect(readFileSync("public/etiketter/etiketter-makrill.html", "utf8")).toContain(`logo: "${JUL_KOLLI_LOGO}"`);
    for (const site of ["shop", "wholesale", "production"] as const)
      expect(canAccessRoute(site as never, "/jul/kolli")).toBe(canAccessRoute(site as never, "/jul"));
  });
});
