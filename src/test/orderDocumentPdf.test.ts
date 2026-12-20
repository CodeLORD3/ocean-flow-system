import { afterEach, describe, expect, it, vi } from "vitest";
import type { SlipOrder } from "@/lib/customerOrderPackingSlip";
import { buildOrderDocumentPdf, downloadOrderDocument } from "@/lib/orderDocumentPdf";

const order = {
  id: "test-order",
  stores: { name: "Testbutik" },
  desired_delivery_date: "2026-10-19",
  shop_order_lines: [{ products: { name: "Testvara", wholesale_price: 20 }, quantity_ordered: 5, quantity_delivered: 4, unit: "kg" }],
};

afterEach(() => vi.restoreAllMocks());

describe("order PDF delivery", () => {
  it("produces a PDF without changing the order", () => {
    const original = structuredClone(order);
    for (const kind of ["packing", "delivery"] as const) {
      const bytes = buildOrderDocumentPdf(order, kind).output("arraybuffer");
      expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
      expect(bytes.byteLength).toBeGreaterThan(1000);
    }
    expect(order).toEqual(original);
  });

  it("keeps each customer card on one page and moves it when space runs out", () => {
    const card: SlipOrder = {
      id: "customer", orderNumber: "ERIK-TEST", webNumber: "", storeId: "store", storeName: "Eriksberg",
      customerName: "Testkund", customerPhone: "", wantedDate: "2026-12-22", wantedTime: "11:00",
      createdAt: "", status: "ny", orderType: "upphamtning", source: "", note: "Anteckning ".repeat(20),
      allergyNote: "Mjölk", address: "", lines: Array.from({ length: 6 }, (_, i) => ({
        id: String(i), name: `Vara ${i}`, category: "Skaldjur", unit: "st", ordered: 2,
        packed: null, note: "", unlinked: false,
      })),
    };
    const original = structuredClone(card);
    const doc = buildOrderDocumentPdf(order, "packing", [card, { ...card, id: "two" }, { ...card, id: "three" }]);
    const pages = (doc.internal.pages as unknown as string[][]).slice(1).map(commands => commands.join("\n"));
    for (let i = 1; i <= 3; i++) {
      const matchingPages = pages.filter(page => page.includes(`Kund ${i} av 3`));
      expect(matchingPages).toHaveLength(1);
      expect(matchingPages[0]).toContain("Vara 5");
      expect(matchingPages[0]).toContain("ALLERGI");
    }
    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
    expect(card).toEqual(original);
    const raw = doc.output();
    expect(raw).toContain("Kund 1 av 3");
    expect(raw).toContain("Kund 3 av 3");
    expect(raw).toContain("ALLERGI");
  });

  it("downloads directly without a popup and retains the URL until after the click", async () => {
    vi.useFakeTimers();
    Object.defineProperty(window, "matchMedia", { configurable: true, value: vi.fn(() => ({ matches: false })) });
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:order") });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const popup = vi.spyOn(window, "open");
    try {
      await downloadOrderDocument(order, "packing");
      expect(click).toHaveBeenCalledOnce();
      expect(popup).not.toHaveBeenCalled();
      expect(URL.revokeObjectURL).not.toHaveBeenCalled();
      vi.advanceTimersByTime(30_000);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:order");
    } finally { vi.useRealTimers(); }
  });
});