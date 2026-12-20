import { describe, it, expect, vi } from "vitest";
import { customerAppendixHtml, buildSlipOrders, type SlipOrder } from "@/lib/customerOrderPackingSlip";
import { buildOrderDocumentPdf } from "@/lib/orderDocumentPdf";

const { calls } = vi.hoisted(() => ({ calls: [] as [string, ...unknown[]][] }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => {
  calls.push(["from", table]);
  const q: any = {};
  for (const method of ["select", "gte", "lte", "order", "limit", "eq", "in", "is", "gt"]) q[method] = (...args: unknown[]) => { calls.push([method, ...args]); return q; };
  q.then = (resolve: any) => resolve({ data: [], error: null });
  return q;
} } }));
import { fetchPackingCustomerOrders } from "@/hooks/useWholesaleCustomerOrders";

const customer: SlipOrder = { id: "c1", orderNumber: "KB-1", webNumber: "", storeId: "s1", storeName: "Butik", customerName: "Kund <Anna>", customerPhone: "070123", wantedDate: "2026-12-21", wantedTime: "11:00", createdAt: "2026-12-20T08:00:00Z", status: "ny", orderType: "upphamtning", source: "shopify", note: "Utan citron", allergyNote: "Ingen selleri", address: "", lines: [
  { id: "a", name: "Webbvara", category: null, unit: "st", ordered: 2, packed: 1, note: "", unlinked: true },
  { id: "b", name: "Räkor", category: "Skaldjur", unit: "kg", ordered: 0.5, packed: null, note: "", unlinked: false },
] };
const order = { id: "w1", store_id: "s1", stores: { name: "Butik" }, desired_delivery_date: "2026-12-21", shop_order_lines: [{ products: { name: "Grossistvara" }, quantity_ordered: 3, unit: "kg" }] };

describe("kundbeställningar under grossistraderna", () => {
  it("utelämnar hela avsnittet när inga kundbeställningar finns", () => {
    expect(customerAppendixHtml([], "Butik", "2026-12-21")).toBe("");
  });
  it("återanvänder kundorderblock med fast kategoriordning, kontakt, tid och packat", () => {
    const html = customerAppendixHtml([customer], "Butik", "2026-12-21");
    expect(html).toContain("Kundbeställningar för Butik");
    for (const text of ["(1 st)", "Kund &lt;Anna&gt;", "070123", "KB-1", "11:00", "Utan citron", "ej kopplad", "0,5", "1 st"]) expect(html).toContain(text);
    expect(html.indexOf("Skaldjur (")).toBeLessThan(html.indexOf("Övrigt ("));
    expect(html).not.toContain('<div class="sign">');
    expect(html).not.toContain("Packsedel kundbeställning</div>");
  });
  it("läser endast aktiva ej avbokade ej utlämnade ordrar för exakt butik och leveransdag", async () => {
    calls.length = 0;
    await fetchPackingCustomerOrders(order);
    expect(calls).toContainEqual(["eq", "store_id", "s1"]);
    expect(calls).toContainEqual(["gte", "wanted_date", "2026-12-21"]);
    expect(calls).toContainEqual(["lte", "wanted_date", "2026-12-21"]);
    for (const field of ["archived_at", "cancelled_at", "handed_over_at"]) expect(calls).toContainEqual(["is", field, null]);
    expect(calls).toContainEqual(["in", "status", ["ny", "bekraftad", "packad", "delvis_utlamnad"]]);
  });
  it("läser inte andra butiker eller dagar när grossistordern saknar dem", async () => {
    calls.length = 0;
    expect(await fetchPackingCustomerOrders({ desired_delivery_date: "2026-12-21" })).toEqual([]);
    expect(calls).toEqual([]);
  });
  it("PDF lägger kundblock efter grossistrader och före totaler, utan att ändra originalet", () => {
    const before = structuredClone(order);
    const pdf = buildOrderDocumentPdf(order, "packing", [customer]).output();
    expect(pdf.indexOf("Grossistvara")).toBeLessThan(pdf.indexOf("KUND:"));
    expect(pdf.indexOf("KUND:")).toBeLessThan(pdf.indexOf("Antal rader:"));
    expect(pdf).toContain("KB-1");
    expect(pdf).toContain("Allergi");
    expect(pdf).toContain("Ingen selleri");
    expect(pdf).toContain("Ej kopplad");
    expect(order).toEqual(before);
    expect(buildOrderDocumentPdf(order, "delivery", [customer]).output()).not.toContain("KB-1");
  });
});
