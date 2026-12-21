import { describe, expect, it, vi } from "vitest";
import { buildLotLabelPdf, LABEL_H, LABEL_W, lotUrl, PUBLIC_APP_URL, type LotLabel } from "@/lib/lotQrLabelPdf";
import { buildLotLabelDoc } from "@/lib/lotLabelPdf";
import { buildPackLabelDoc } from "@/lib/customerOrderLabelPdf";
import { LABEL_FORMATS, labelFormat } from "@/lib/labelFormat";

const FORMATS = Object.values(LABEL_FORMATS);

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
  it("provides Zebra 102 × 182 mm as the third format", () => {
    expect(FORMATS).toHaveLength(3);
    expect(labelFormat("zebra-102x182")).toMatchObject({ widthMm: 102, heightMm: 182 });
  });

  it("lays content out for 102 × 105 mm and uses the chosen format's exact portrait page, one label per copy", async () => {
    expect(LABEL_W).toBe(102);
    expect(LABEL_H).toBe(105);
    for (const f of FORMATS) {
      const doc = await buildLotLabelPdf([short, long], 2, f);
      expect(doc.getNumberOfPages()).toBe(4);
      for (let page = 1; page <= 4; page++) {
        doc.setPage(page);
        expect(doc.internal.pageSize.getWidth()).toBeCloseTo(f.widthMm, 6);
        expect(doc.internal.pageSize.getHeight()).toBeCloseTo(f.heightMm, 6);
      }
    }
  });

  it("fits the long example on all three formats", async () => {
    for (const f of FORMATS) await expect(buildLotLabelPdf([long], 1, f)).resolves.toBeTruthy();
  });

  it("falls back to DYMO 104 × 159 mm when no format is saved", () => {
    expect(labelFormat(undefined).id).toBe("dymo-104x159");
    expect(labelFormat("okänt").id).toBe("dymo-104x159");
    expect(labelFormat("brother-102x105").heightMm).toBe(105);
  });

  it("arrival and pack labels use the chosen format and reject overflow with the format's size", async () => {
    for (const f of FORMATS) {
      const lot = await buildLotLabelDoc([{ lotNumber: "FS-1", productName: "Kokta räkor", quantityKg: 5, catchArea: "FAO 27", vesselName: "Ellen", bestBefore: "2026-12-10", shelfLifeOpenDays: 3, supplierLotNumber: "L-9", identificationMark: "SE 6742 EU" }], 1, f);
      expect(lot.internal.pageSize.getHeight()).toBeCloseTo(f.heightMm, 6);
      const pack = buildPackLabelDoc([{ productName: "Kokta räkor", weightKg: 1.234, unit: "kg", pricePerUnit: 299, total: 368.97, packedDate: "2026-12-08", bestBefore: "2026-12-10", shelfLifeOpenDays: 3, lotNumber: "FS-1" }], f);
      expect(pack.internal.pageSize.getWidth()).toBeCloseTo(f.widthMm, 6);
    }
    await expect(buildLotLabelDoc([{ lotNumber: "FS-1", productName: "x", catchArea: "Skagerrak ".repeat(200) }], 1, LABEL_FORMATS["brother-102x105"])).rejects.toThrow("102 × 105 mm");
    expect(() => buildPackLabelDoc([{ productName: "Räkor ".repeat(80), weightKg: 1, unit: "kg", pricePerUnit: null, total: null, packedDate: "2026-12-08" }])).toThrow("ryms inte");
  });

  it("preserves the published /lot/ link", () => {
    expect(PUBLIC_APP_URL).toBe("https://makrilltrade.com");
    expect(lotUrl(short.lotId)).toBe("https://makrilltrade.com/lot/00000000-0000-0000-0000-000000000001");
  });

  it("rejects oversized content instead of silently cutting off traceability data", async () => {
    await expect(buildLotLabelPdf([{ ...short, catchArea: "Skagerrak och Kattegatt ".repeat(120) }])).rejects.toThrow("ryms inte");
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