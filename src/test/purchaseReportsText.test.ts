import { describe, expect, it } from "vitest";
import { formatPurchaseReportsText, stockholmDate, type CopyReportLine } from "@/lib/purchaseReportsText";

const report = { id: "r1", report_date: "2026-12-10", document_number: "27198", supplier_id: "s1", supplier_name_raw: null };
const line: CopyReportLine = { report_id: "r1", product_name: "Torsk", supplier_article_no: "123", supplier_name: null, quantity: 12.5, unit: "kg", kolli: 2, lot_numbers: ["A1", "A2"], unit_price: 80, vessel_name: "Båten", vessel_reg: "GG1", vessel_nation: null, catch_area: "FAO 27" };

describe("följesedlar som text", () => {
  it("bevarar dokumentnummer, kolli, samtliga partier och radvärden", () => {
    expect(formatPurchaseReportsText("2026-12-10", [report], [line], [{ id: "s1", name: "GFA" }])).toBe(
      "FÖLJESEDLAR 2026-12-10\n\n--- GFA | 27198 | 2026-12-10 | Total kolli: 2 ---\nProdukt | Artikelnr | Antal/vikt + enhet | Kolli | Partinummer | Pris/enhet | Fartyg/ursprung\nTorsk | 123 | 12,5 kg | 2 | A1, A2 | 80 | Båten, GG1, FAO 27");
  });
  it("markerar saknade kolli och partier utan att gissa totalsumman", () => {
    const text = formatPurchaseReportsText("2026-12-10", [report], [{ ...line, kolli: null, lot_numbers: [" "] }]);
    expect(text).toContain("Total kolli: SAKNAS");
    expect(text).toContain("12,5 kg | SAKNAS | SAKNAS");
  });
  it("bevarar nollvärden och ignorerar andra rapporters rader samt personfält", () => {
    const reportWithNotes = { ...report, notes: "Privat personuppgift" };
    const text = formatPurchaseReportsText("2026-12-10", [reportWithNotes], [{ ...line, kolli: 0, unit_price: 0 }, { ...line, report_id: "other", product_name: "Annan" }]);
    expect(text).toContain("Total kolli: 0");
    expect(text).toContain("| 0 | A1, A2 | 0 |");
    expect(text).not.toContain("Privat personuppgift");
    expect(text).not.toContain("Annan");
  });
  it("använder Stockholms datum vid UTC-dygnsgränsen", () => {
    expect(stockholmDate(new Date("2026-12-09T23:30:00Z"))).toBe("2026-12-10");
    expect(stockholmDate(new Date("2026-06-09T22:30:00Z"))).toBe("2026-06-10");
  });
});