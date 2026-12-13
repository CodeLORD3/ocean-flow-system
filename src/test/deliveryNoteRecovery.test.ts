import { describe, expect, it } from "vitest";
import { approveDeliveryNote, type SupplierDocument } from "../../supabase/functions/_shared/purchasing/deliveryNote";

const doc = {
  id: "doc", status: "utkast", doc_type: "foljesedel", parse_status: "tolkad",
  purchase_report_id: null, file_hash: "hash", document_number: "UL178646", supplier_id: "supplier",
  document_date: "2026-12-13", parsed: { lines: [{ product_name: "Torsk", quantity: 2, unit_price: 10 }] },
} as SupplierDocument;

function client(status: string, count: number, hash = "hash", number = "UL178646") {
  const calls: { table: string; op: string; value?: any; filters: Record<string, unknown> }[] = [];
  return {
    calls,
    from(table: string) {
      const call = { table, op: "select", value: undefined as any, filters: {} as Record<string, unknown> };
      const result = () => {
        calls.push(call);
        if (table === "purchase_reports" && call.op === "select") {
          const matches = call.filters.file_hash ? call.filters.file_hash === hash :
            call.filters.document_number === number;
          return { data: matches ? [{ id: "old", status, file_hash: hash, document_number: number,
            supplier_id: "supplier", file_name: "old.pdf" }] : [], error: null };
        }
        if (table === "purchase_reports" && call.op === "insert") return { data: { id: "new" }, error: null };
        if (table === "purchase_report_lines" && call.op === "select") return { count, error: null };
        return { data: [], error: null };
      };
      const q: any = {
        select: () => q, eq: (key: string, value: unknown) => { call.filters[key] = value; return q; },
        order: () => q, range: () => q, single: () => q,
        insert: (value: unknown) => { call.op = "insert"; call.value = value; return q; },
        update: (value: unknown) => { call.op = "update"; call.value = value; return q; },
        delete: () => { call.op = "delete"; return q; },
        then: (resolve: (value: unknown) => void) => Promise.resolve(result()).then(resolve),
      };
      return q;
    },
  };
}
const ctx = { products: [{ id: "fish", name: "Torsk", sku: "TORSK" }], suppliers: [], sizeGrades: [] };

describe("återstart efter avbruten följesedelsattest", () => {
  it("bevarar returbacken som avvisad och attesterar bara varan", async () => {
    const c = client("Bearbetar", 0);
    await approveDeliveryNote(c, { ...doc, parsed: { lines: [
      { product_name: "Torsk", quantity: 2, unit_price: 10 },
      { product_name: "Returback SRS back", supplier_article_no: "191004", quantity: 9, unit: "st", unit_price: 40 },
    ] } }, ctx, () => "file");
    const rejected = c.calls.find(x => x.table === "purchase_report_rejected_lines" && x.op === "insert")?.value;
    expect(rejected).toEqual([expect.objectContaining({ reason: "Emballage, ingen vara", raw_data: expect.objectContaining({ supplier_article_no: "191004", quantity: 9, unit: "st" }) })]);
    expect(c.calls.find(x => x.table === "purchase_report_lines" && x.op === "insert")?.value).toHaveLength(1);
  });
  it("tar bort tom Bearbetar och avvisade rader, attesterar på nytt", async () => {
    const c = client("Bearbetar", 0);
    expect(await approveDeliveryNote(c, doc, ctx, () => "file")).toBe("new");
    expect(c.calls.filter(x => x.op === "delete").map(x => x.table))
      .toEqual(["purchase_report_rejected_lines", "purchase_reports"]);
    expect(c.calls.find(x => x.table === "purchase_report_lines" && x.op === "insert")?.value)
      .toEqual([expect.objectContaining({ report_id: "new", product_id: "fish", quantity: 2 })]);
    expect(c.calls.find(x => x.table === "supplier_documents" && x.op === "update")?.value)
      .toMatchObject({ status: "attesterad", purchase_report_id: "new" });
  });
  it("återställer via file_hash även utan samma dokumentnummer", async () => {
    const c = client("Bearbetar", 0, "hash", "other");
    expect(await approveDeliveryNote(c, doc, ctx, () => "file")).toBe("new");
    expect(c.calls.filter(x => x.op === "delete")).toHaveLength(2);
  });
  it("återställer via dokumentnummer och leverantör även om hash skiljer sig", async () => {
    const c = client("Bearbetar", 0, "other");
    expect(await approveDeliveryNote(c, doc, ctx, () => "file")).toBe("new");
    expect(c.calls.filter(x => x.op === "delete")).toHaveLength(2);
  });
  it.each([["Bearbetar", 1], ["Klar", 0]])("bevarar %s med %i rader", async (status, count) => {
    const c = client(String(status), Number(count));
    await expect(approveDeliveryNote(c, doc, ctx, () => "file")).rejects.toThrow("Redan registrerad");
    expect(c.calls.filter(x => x.op === "delete")).toHaveLength(0);
  });
});