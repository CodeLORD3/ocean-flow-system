import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { printPurchaseDocument } from "@/lib/printPurchaseDocument";
import { getPurchaseDocumentUrl } from "@/lib/purchaseDocumentUrl";

vi.mock("@/lib/purchaseDocumentUrl", () => ({ getPurchaseDocumentUrl: vi.fn() }));

describe("original purchase document printing", () => {
  let tab: { document: Document; opener: unknown; closed: boolean; close: ReturnType<typeof vi.fn>; location: { replace: ReturnType<typeof vi.fn> }; focus: ReturnType<typeof vi.fn>; print: ReturnType<typeof vi.fn>; addEventListener: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    vi.useFakeTimers();
    tab = { document: document.implementation.createHTMLDocument(), opener: window, closed: false, close: vi.fn(), location: { replace: vi.fn() }, focus: vi.fn(), print: vi.fn(), addEventListener: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Chrome/131");
    vi.mocked(getPurchaseDocumentUrl).mockResolvedValue("https://documents.example/signed-original.pdf");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, blob: async () => new Blob(["original"], { type: "application/pdf" }) }));
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:original"), revokeObjectURL: vi.fn() });
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

  it("signs the original URL and prints the loaded PDF, not the report page", async () => {
    await printPurchaseDocument("/storage/v1/object/public/leverantorsdokument/original.pdf", "original.pdf");
    expect(getPurchaseDocumentUrl).toHaveBeenCalledWith("/storage/v1/object/public/leverantorsdokument/original.pdf");
    expect(fetch).toHaveBeenCalledWith("https://documents.example/signed-original.pdf");
    const frame = tab.document.querySelector("iframe");
    if (!frame) throw new Error("Missing document frame");
    const print = vi.fn();
    Object.defineProperty(frame, "contentWindow", { value: { focus: vi.fn(), print } });
    frame.dispatchEvent(new Event("load"));
    expect(print).toHaveBeenCalledTimes(1);
    expect(tab.print).not.toHaveBeenCalled();
    expect(tab.opener).toBeNull();
  });

  it("opens the signed original directly on Safari", async () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Version/18 Safari/605.1");
    await printPurchaseDocument("stored.pdf", "original.pdf");
    expect(tab.location.replace).toHaveBeenCalledWith("https://documents.example/signed-original.pdf");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("falls back to the original when PDF printing is denied", async () => {
    await printPurchaseDocument("stored.pdf", "original.pdf");
    const frame = tab.document.querySelector("iframe");
    if (!frame) throw new Error("Missing document frame");
    Object.defineProperty(frame, "contentWindow", { value: { focus: vi.fn(), print: () => { throw new Error("Denied"); } } });
    frame.dispatchEvent(new Event("load"));
    expect(tab.location.replace).toHaveBeenCalledWith("https://documents.example/signed-original.pdf");
  });

  it("opens the original if embedded loading times out", async () => {
    await printPurchaseDocument("stored.pdf", "original.pdf");
    vi.advanceTimersByTime(15000);
    expect(tab.location.replace).toHaveBeenCalledWith("https://documents.example/signed-original.pdf");
  });

  it("prints the original image after it loads", async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: true, blob: async () => new Blob(["image"], { type: "image/png" }) } as Response);
    await printPurchaseDocument("stored.png", "original.png");
    const image = tab.document.querySelector("img");
    if (!image) throw new Error("Missing original image");
    image.dispatchEvent(new Event("load"));
    expect(tab.print).toHaveBeenCalledTimes(1);
  });

  it("shows an error in the reserved tab if the private file cannot be signed", async () => {
    vi.mocked(getPurchaseDocumentUrl).mockRejectedValue(new Error("Följesedeln kunde inte öppnas."));
    await expect(printPurchaseDocument("stored.pdf", "original.pdf")).rejects.toThrow("Följesedeln kunde inte öppnas.");
    expect(tab.close).not.toHaveBeenCalled();
    expect(tab.document.body.textContent).toContain("Följesedeln kunde inte öppnas.");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("reports blocked popups without fetching a private document", async () => {
    vi.mocked(window.open).mockReturnValue(null);
    await expect(printPurchaseDocument("stored.pdf", "original.pdf")).rejects.toThrow("Tillåt popupfönster");
    expect(getPurchaseDocumentUrl).not.toHaveBeenCalled();
  });
});