import { describe, expect, it, vi } from "vitest";
vi.mock("qrcode", async (orig) => {
  const real = (await orig()) as any;
  return { default: { create: real.default.create, toDataURL: vi.fn(async () => "data:image/png;base64,AA==") } };
});
import QRCode from "qrcode";
import { gearCategoryForLot, labelOriginFromLot, lotQrImage, productionMethodOf, QR_MIN_MM } from "@/lib/foodLabelLot";
import { lotUrl } from "@/lib/lotQrLabelPdf";

describe("redskap från partiet", () => {
  it("väljs bara vid entydig träff", () => {
    expect(gearCategoryForLot("OTB", null)).toBe("Trålar");
    expect(gearCategoryForLot("fpo", "")).toBe("Tinor och fällor");
    expect(gearCategoryForLot(null, "krokar och linor")).toBe("Krokar och linor");
    expect(gearCategoryForLot("XYZ", "burar")).toBe("Tinor och fällor");
    expect(gearCategoryForLot("OTB", "Tinor och fällor")).toBe("");
  });
  it("läser partiernas fritext utan att gissa", () => {
    expect(gearCategoryForLot(null, "Trål")).toBe("Trålar");
    expect(gearCategoryForLot(null, "Fångad med Trål")).toBe("Trålar");
    expect(gearCategoryForLot(null, "Trålar")).toBe("Trålar");
    expect(gearCategoryForLot(null, "Andra trålar (ej specificerade) (TX)")).toBe("Trålar");
    expect(gearCategoryForLot(null, "Tinor (FPO)")).toBe("Tinor och fällor");
    expect(gearCategoryForLot(null, "Krok / Lina")).toBe("Krokar och linor");
    expect(gearCategoryForLot(null, "Nät / Garn")).toBe("Nät/garn");
    expect(gearCategoryForLot(null, "Handplockat")).toBe("");
    expect(gearCategoryForLot(null, "Övrigt / Okänt")).toBe("");
    expect(gearCategoryForLot("HAV", null)).toBe("");
    expect(gearCategoryForLot(null, "Tinor (OTB)")).toBe("");
  });
});

describe("ursprung på etiketten hämtas från partiet", () => {
  const lot = { lot_number: "P1", production_method: "Fångad", catch_area: "Nordsjön", fishing_gear: "Trål", fishing_gear_code: null };
  it("fångad vara med område och redskap kan skrivas ut", () => {
    expect(labelOriginFromLot(lot)).toEqual({ metod: "Fångad", omrade: "Nordsjön", redskap: "Trålar", stopp: null });
  });
  it("läser stavningen Fangad", () => {
    expect(productionMethodOf("Fangad")).toBe("Fångad");
    expect(productionMethodOf("Odlad (vattenbruk)")).toBe("Odlad");
    expect(productionMethodOf("Egen produktion")).toBeNull();
  });
  it("stoppar när fångstområde eller redskap saknas", () => {
    expect(labelOriginFromLot({ ...lot, catch_area: null, fishing_gear: null }).stopp).toContain("saknar fångstområde och redskap");
    expect(labelOriginFromLot({ ...lot, fishing_gear: "Handplockat" }).stopp).toContain("inte säkert kan översättas");
  });
  it("odlad vara kräver odlingsland men inget redskap", () => {
    expect(labelOriginFromLot({ ...lot, production_method: "Odlad", fishing_gear: null }).stopp).toBeNull();
    expect(labelOriginFromLot({ ...lot, production_method: "Odlad", catch_area: "" }).stopp).toContain("saknar odlingsland");
  });
  it("stoppar när produktionsmetod saknas", () => {
    expect(labelOriginFromLot({ ...lot, production_method: null }).stopp).toContain("saknar produktionsmetod");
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
