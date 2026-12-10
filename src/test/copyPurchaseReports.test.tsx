import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ from: vi.fn(), success: vi.fn(), notice: vi.fn(), error: vi.fn(), writeText: vi.fn(), eq: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from } }));
vi.mock("sonner", () => ({ toast: Object.assign(mocks.notice, { success: mocks.success, error: mocks.error }) }));
import { CopyPurchaseReportsButton } from "@/components/purchase/CopyPurchaseReportsButton";

let reports: object[];
const line = { report_id: "r1", product_name: "Torsk", supplier_article_no: null, supplier_name: "GFA", quantity: 12.5, unit: "kg", kolli: 2, lot_numbers: ["A1"], unit_price: 80, vessel_name: null, vessel_reg: null, vessel_nation: null, catch_area: null };

beforeEach(() => {
  vi.clearAllMocks();
  reports = [{ id: "r1", report_date: "2026-12-10", document_number: "123", supplier_id: null, supplier_name_raw: "GFA" }];
  mocks.writeText.mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: mocks.writeText } });
  mocks.from.mockImplementation((table: string) => {
    const query = { select: vi.fn().mockReturnThis(), eq: mocks.eq, order: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({ data: table === "purchase_reports" ? reports : [line], error: null }) };
    mocks.eq.mockImplementation(() => query);
    return query;
  });
});
afterEach(cleanup);

describe("kopiera följesedlar", () => {
  it("hämtar valt rapportdatum och kopierar text med korrekta antal", async () => {
    render(<CopyPurchaseReportsButton />);
    fireEvent.change(screen.getByLabelText("Datum för följesedlar"), { target: { value: "2026-12-10" } });
    fireEvent.click(screen.getByRole("button", { name: /Kopiera/ }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Kopierat: 1 följesedlar, 1 rader"));
    expect(mocks.eq).toHaveBeenCalledWith("report_date", "2026-12-10");
    expect(mocks.writeText).toHaveBeenCalledWith(expect.stringContaining("12,5 kg | 2 | A1 | 80"));
  });
  it("öppnar manuell kopiering om urklipp nekas", async () => {
    mocks.writeText.mockRejectedValue(new Error("NotAllowedError"));
    render(<CopyPurchaseReportsButton />);
    fireEvent.click(screen.getByRole("button", { name: /Kopiera/ }));
    const text = await screen.findByRole("textbox", { name: "Följesedlar att kopiera" });
    expect((text as HTMLTextAreaElement).value).toContain("Torsk");
    expect(mocks.success).not.toHaveBeenCalled();
  });
  it("kopierar ingenting när dagens rapporter saknas", async () => {
    reports = [];
    render(<CopyPurchaseReportsButton />);
    fireEvent.click(screen.getByRole("button", { name: /Kopiera/ }));
    await waitFor(() => expect(mocks.notice).toHaveBeenCalledWith("Inga följesedlar idag"));
    expect(mocks.writeText).not.toHaveBeenCalled();
    expect(mocks.from).toHaveBeenCalledTimes(1);
  });
});