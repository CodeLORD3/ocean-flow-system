import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Tillfälliga hållbarhetstak (beslut 2026-12-11, dnr 2026-27830): ingen etikett under A till D får längre tid än taket.
const html = readFileSync("public/etiketter/etiketter-makrill.html", "utf8");
const tak: Record<string, number> = JSON.parse(html.match(/const HB_TAK = (\{[^}]*\});/)![1]);
const hbTakSrc = html.match(/const hbTak = (\(h, p\) => \{[^\n]*\});/)![1];
const hbAvSrc = html.match(/const hbAv = (p => hbTak\([^\n;]*\));/)![1];

function hbAvMed(edits: Record<string, { hb?: number }>) {
  return new Function("HB_TAK", "artAv", `const hbTak = ${hbTakSrc}; return ${hbAvSrc};`)(tak, (p: { id: string }) => edits[p.id] || {});
}

const FORVANTAT: Record<string, number> = {
  "HAVS-001-K": 4, "HAVS-001-K-STJ": 4, "FS-007-K": 4, "FS-007-K-HEL": 4, "SK-002-K": 4,
  "FS-010-KS": 4, "FS-010-KN": 4, "FS-010-KD": 4, "FS-010-KA": 4,
  "KK-003": 4, "KK-002": 4, "KK-041": 4, "KK-043": 4, "FS-009-LOS": 4,
  "KK-016": 21, "SI-011": 21, "KK-012": 21, "KK-013": 21, "KK-015": 21, "SI-003": 21, "SI-005": 21, "KK-014": 21, "SI-004": 21,
  "KK-006": 21, "KK-010": 21, "KK-007": 21, "KK-037": 21, "KK-008": 21, "KK-005": 21, "KK-009": 21, "KK-011": 21,
};

describe("tillfällig hållbarhet A till E", () => {
  it("har tak för varje beslutad familj", () => {
    expect(tak).toEqual(FORVANTAT);
  });

  it("registrets egna hb ligger inte över taket", () => {
    for (const [fam, max] of Object.entries(tak)) {
      const rader = [...html.matchAll(new RegExp(`(?:id|fam): "${fam}"[^\\n]*?hb: (\\d+)`, "g"))];
      const fasta = rader.length ? rader : [...html.matchAll(new RegExp(`"${fam}"[^\\n]*\\n[^\\n]*hb: (\\d+)`, "g"))];
      for (const m of fasta) expect(Number(m[1]), fam).toBeLessThanOrEqual(max);
    }
    // Hummerraderna byggs i en gemensam map med hb för alla fyra.
    expect(html).toContain('id, fam: id, grp: "skaldjur", namn, bet: null, vikt: null, hb: 4,');
  });

  it("en sparad rättning kan inte ge längre tid än taket", () => {
    const hbAv = hbAvMed({ "FS-007-K-L": { hb: 9 }, "KK-006-2HG": { hb: 30 }, "KK-043-1HG": { hb: 14 }, "KK-012-2HG": { hb: 30 } });
    expect(hbAv({ id: "FS-007-K-L", fam: "FS-007-K", hb: 4 })).toBe(4);
    expect(hbAv({ id: "KK-006-2HG", fam: "KK-006", hb: 21 })).toBe(21);
    expect(hbAv({ id: "KK-043-1HG", fam: "KK-043", hb: 4 })).toBe(4);
    expect(hbAv({ id: "KK-012-2HG", fam: "KK-012", hb: 21 })).toBe(21);
    // Regel E: lösviktsräkor, rättning på 10 kapas till 4; leverantörsmärkta FS-009 rörs inte.
    expect(hbAvMed({ "FS-009-LOS": { hb: 10 }, "FS-009": { hb: 10 } })({ id: "FS-009-LOS", hb: 10 })).toBe(4);
    expect(hbAvMed({ "FS-009": { hb: 10 } })({ id: "FS-009", hb: 10 })).toBe(10);
  });

  it("sänker bara, höjer aldrig, och rör inte varor utanför regeln", () => {
    const hbAv = hbAvMed({ "FS-027-KOT": { hb: 9 }, "KK-009-1HG": { hb: 7 } });
    expect(hbAv({ id: "KK-009-1HG", fam: "KK-009", hb: 21 })).toBe(7);
    expect(hbAv({ id: "FS-027-KOT", fam: "FS-027-KOT", hb: 5 })).toBe(9);
    expect(hbAv({ id: "FS-010-KOT", fam: "FS-010-KOT", hb: 365 })).toBe(365);
    expect(hbAv({ id: "KK-017-2HG", fam: "KK-017", hb: 30 })).toBe(30);
  });
});
