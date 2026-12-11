import { describe, expect, it } from "vitest";
import { defaultTemperatureSign, parseHaccpTemperature } from "@/lib/haccpTemperature";

describe("HACCP temperaturens tecken och fryskontroll", () => {
  it("19,5 med fryspunktens förval minus blir -19.5", () => {
    expect(defaultTemperatureSign(-18)).toBe(-1);
    expect(parseHaccpTemperature("19,5", defaultTemperatureSign(-18), -18)).toMatchObject({ ok: true, value: -19.5, requiresConfirmation: false });
  });
  it.each(["9,5", "19", "195"])("nekar frysformatet %s", raw => {
    expect(parseHaccpTemperature(raw, -1, -18).ok).toBe(false);
  });
  it("09,5 är en möjlig avvikelse och kräver bekräftelse", () => {
    expect(parseHaccpTemperature("09,5", -1, -18)).toMatchObject({ ok: true, value: -9.5, requiresConfirmation: true });
  });
  it.each(["-19,5", "−19,5"])("skrivet minus i %s styr tecknet även med plus valt", raw => {
    expect(parseHaccpTemperature(raw, 1, -18)).toMatchObject({ ok: true, value: -19.5, sign: -1, requiresConfirmation: false });
  });
  it("plus valt för frys ger kontrollfråga och får registreras efter bekräftelse", () => {
    expect(parseHaccpTemperature("19,5", 1, -18)).toMatchObject({ ok: true, value: 19.5, requiresConfirmation: true });
  });
  it("kyldisk 1,6 är 1.6 utan frysformatkrav", () => {
    expect(defaultTemperatureSign(4)).toBe(1);
    expect(parseHaccpTemperature("1,6", 1, 4)).toMatchObject({ ok: true, value: 1.6, requiresConfirmation: false });
  });
  it("mottagning utan fryspunkt har plus som förval men kan registrera minus", () => {
    expect(defaultTemperatureSign(null)).toBe(1);
    expect(parseHaccpTemperature("19,5", -1)).toMatchObject({ ok: true, value: -19.5, requiresConfirmation: false });
  });
  it("gränsen -18.0 kräver inte bekräftelse när den uppfylls", () => {
    expect(parseHaccpTemperature("18,0", -1, -18)).toMatchObject({ ok: true, value: -18, requiresConfirmation: false });
  });
  it.each(["", "abc", "19,5,0", "--19,5"])("nekar ogiltigt värde %s", raw => {
    expect(parseHaccpTemperature(raw, -1, -18).ok).toBe(false);
  });
  it("punkt som decimaltecken accepteras", () => {
    expect(parseHaccpTemperature("19.5", -1, -18)).toMatchObject({ ok: true, value: -19.5 });
  });
});