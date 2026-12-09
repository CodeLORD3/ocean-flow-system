import { describe, it, expect } from "vitest";
import { kolliFieldsFromParsed, parseKolli, sumKolli } from "./purchaseLineKolli";

describe("kolli från följesedel", () => {
  it("läser kolli som heltal", () => {
    expect(parseKolli("2 kollin")).toBe(2);
    expect(parseKolli(4)).toBe(4);
    expect(parseKolli(null)).toBeNull();
  });
  it("flaggar Kolli saknas när kolli står i dokumentet men inte lästes ut", () => {
    expect(kolliFieldsFromParsed({ kolli: null, kolli_printed: true, lot_numbers: ["10012.6347376"] }))
      .toEqual({ kolli: null, kolli_saknas: true, parti_saknas: false });
  });
  it("flaggar Parti saknas när parti står men inte lästes ut", () => {
    expect(kolliFieldsFromParsed({ kolli: 1, lot_numbers: [], lots_printed: true }).parti_saknas).toBe(true);
  });
  it("flaggar inte när uppgiften inte står i dokumentet", () => {
    expect(kolliFieldsFromParsed({ kolli: null, lot_numbers: [] }))
      .toEqual({ kolli: null, kolli_saknas: false, parti_saknas: false });
  });
  it("summerar kolli per rapport", () => {
    expect(sumKolli([{ kolli: 1 }, { kolli: 2 }, { kolli: null }])).toBe(3);
  });
});
