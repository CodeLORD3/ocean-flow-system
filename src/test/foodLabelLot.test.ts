import { describe, expect, it, vi } from "vitest";
vi.mock("qrcode", async (orig) => {
  const real = (await orig()) as any;
  return { default: { create: real.default.create, toDataURL: vi.fn(async () => "data:image/png;base64,AA==") } };
});
import QRCode from "qrcode";
import { gearCategoryForLot, lotQrImage, QR_MIN_MM } from "@/lib/foodLabelLot";
import { lotUrl } from "@/lib/lotQrLabelPdf";

describe("redskap från partiet", () => {
  it("väljs bara vid entydig träff", () => {
    expect(gearCategoryForLot("OTB", null)).toBe("Trålar");
    expect(gearCategoryForLot("fpo", "")).toBe("Tinor och fällor");
    expect(gearCategoryForLot(null, "krokar och linor")).toBe("Krokar och linor");
    expect(gearCategoryForLot(null, "Trål")).toBe("");
    expect(gearCategoryForLot("XYZ", "burar")).toBe("");
    expect(gearCategoryForLot("OTB", "Tinor och fällor")).toBe("");
  });
});

describe("QR-kod på livsmedelsetiketten", () => {
  it("leder till partisidan, samma adress som partietiketten, och är minst 18 mm", async () => {
    const id = "00000000-0000-4000-8000-000000000001";
    const qr = await lotQrImage(id);
    expect(qr.url).toBe(lotUrl(id));
    expect(qr.url).toBe(`https://makrilltrade.com/lot/${id}`);
    expect((QRCode.toDataURL as any).mock.calls[0][0]).toBe(lotUrl(id));
    expect(qr.mm).toBeGreaterThanOrEqual(QR_MIN_MM);
  });
});
