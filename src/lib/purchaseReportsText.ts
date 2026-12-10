export type CopyReport = {
  id: string;
  report_date: string;
  document_number: string | null;
  supplier_id: string | null;
  supplier_name_raw: string | null;
};

export type CopyReportLine = {
  report_id: string;
  product_name: string;
  supplier_article_no: string | null;
  supplier_name: string | null;
  quantity: number;
  unit: string | null;
  kolli: number | null;
  lot_numbers: string[] | null;
  unit_price: number | null;
  vessel_name: string | null;
  vessel_reg: string | null;
  vessel_nation: string | null;
  catch_area: string | null;
};

export function stockholmDate(now = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

const cell = (value: string | number | null | undefined): string => {
  if (value == null || String(value).trim() === "") return "SAKNAS";
  return String(value).replace(/[\r\n|]+/g, " ").trim();
};
const number = (value: number): string => value.toLocaleString("sv-SE", { maximumFractionDigits: 20 });

/** Only document fields are exported. Never include free-text notes or account data. */
export function formatPurchaseReportsText(date: string, reports: CopyReport[], lines: CopyReportLine[], suppliers: { id: string; name: string }[] = []): string {
  const supplierNames = new Map(suppliers.map(supplier => [supplier.id, supplier.name]));
  const blocks = reports.map(report => {
    const rows = lines.filter(line => line.report_id === report.id);
    const supplier = (report.supplier_id ? supplierNames.get(report.supplier_id) : undefined)
      ?? report.supplier_name_raw ?? rows.find(line => line.supplier_name)?.supplier_name;
    const totalKolli = rows.length > 0 && rows.every(line => line.kolli != null)
      ? number(rows.reduce((sum, line) => sum + (line.kolli ?? 0), 0)) : "SAKNAS";
    const header = `--- ${cell(supplier)} | ${cell(report.document_number)} | ${cell(report.report_date)} | Total kolli: ${totalKolli} ---`;
    const rowTexts = rows.map(line => {
      const lots = (line.lot_numbers ?? []).filter(lot => lot.trim() !== "");
      const origin = [line.vessel_name, line.vessel_reg, line.vessel_nation, line.catch_area].filter(value => value?.trim()).map(value => cell(value)).join(", ");
      return [cell(line.product_name), cell(line.supplier_article_no), `${number(line.quantity)} ${cell(line.unit)}`,
        line.kolli == null ? "SAKNAS" : number(line.kolli), lots.length ? lots.map(cell).join(", ") : "SAKNAS",
        line.unit_price == null ? "" : number(line.unit_price), origin].join(" | ");
    });
    return [header, "Produkt | Artikelnr | Antal/vikt + enhet | Kolli | Partinummer | Pris/enhet | Fartyg/ursprung", ...rowTexts].join("\n");
  });
  return [`FÖLJESEDLAR ${date}`, ...blocks].join("\n\n");
}