import { describe, expect, it, vi } from "vitest";
import { buildLotLabelPdf, LABEL_H, LABEL_W, lotUrl, PUBLIC_APP_URL, type LotLabel } from "@/lib/lotQrLabelPdf";

// Only the canvas-dependent QR renderer is replaced; PDF measurement and Code 128 are real.
vi.mock("qrcode", () => ({ default: { toDataURL: vi.fn(async () =>
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC") } }));

const short: LotLabel = {
  lotId: "00000000-0000-0000-0000-000000000001", lotNumber: "FS-20261130-001",
  productName: "Kokta räkor", weightKg: 12.34,
  dateLabel: "Tillverkat", date: "2026-11-30", bestBefore: "2026-12-03", origin: "Egen tillverkning FSAB",
};
const long: LotLabel = {
  ...short,
  productName: "Kokta stora havskräftor från västkusten för butikens fiskdisk",
  species: "Havskräfta från svenska västkusten", latinName: "Nephrops norvegicus",
  catchArea: "Nordostatlanten FAO 27, delområde IV och IIIa, Skagerrak och Kattegatt",
  fishingGear: "Burar och tinor",
  origin: "Leverantör: Västkustens Fisk och Skaldjur Sverige AB, Göteborg",
};

describe("QR lot label paper and traceability", () => {
  it("uses a fixed 62 mm width and 85 mm length on every portrait page, one label per copy", async () => {
    expect(LABEL_W).toBe(62);
    expect(LABEL_H).toBe(85);
    const doc = await buildLotLabelPdf([short, long], 2);
    expect(doc.getNumberOfPages()).toBe(4);
    for (let page = 1; page <= 4; page++) {
      doc.setPage(page);
      expect(doc.internal.pageSize.getWidth()).toBeCloseTo(62, 6);
      expect(doc.internal.pageSize.getHeight()).toBeCloseTo(85, 6);
    }
  });

  it("preserves the published /lot/ link", () => {
    expect(PUBLIC_APP_URL).toBe("https://makrilltrade.com");
    expect(lotUrl(short.lotId)).toBe("https://makrilltrade.com/lot/00000000-0000-0000-0000-000000000001");
  });

  it("rejects oversized content instead of silently cutting off traceability data", async () => {
    await expect(buildLotLabelPdf([{ ...short, catchArea: "Skagerrak och Kattegatt ".repeat(40) }])).rejects.toThrow("ryms inte");
  });

  it("rejects an overlong part number instead of shrinking below 7.5 pt", async () => {
    await expect(buildLotLabelPdf([{ ...short, lotNumber: "1234567890".repeat(8) }])).rejects.toThrow("ryms inte");
  });

  it("does not alter source lot data", async () => {
    const before = structuredClone(long);
    await buildLotLabelPdf([long]);
    expect(long).toEqual(before);
  });
});