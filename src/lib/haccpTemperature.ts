export type TemperatureSign = -1 | 1;

export const FREEZER_FORMAT_ERROR = "Skriv temperaturen med två siffror och en decimal, till exempel 19,5";

export function defaultTemperatureSign(limitMax?: number | null): TemperatureSign {
  return limitMax != null && limitMax < 0 ? -1 : 1;
}

export function explicitTemperatureSign(raw: string): TemperatureSign | undefined {
  const prefix = raw.trim().charAt(0);
  if (prefix === "-" || prefix === "−") return -1;
  if (prefix === "+") return 1;
  return undefined;
}

export function temperatureMagnitude(raw: string): string {
  return raw.trim().replace(/^[+−-]\s*/, "");
}

export type TemperatureResult =
  | { ok: false; error: string }
  | { ok: true; value: number; sign: TemperatureSign; requiresConfirmation: boolean };

export function parseHaccpTemperature(raw: string, sign: TemperatureSign, limitMax?: number | null): TemperatureResult {
  const magnitude = temperatureMagnitude(raw);
  const freezer = limitMax != null && limitMax < 0;
  if (freezer && !/^\d{2}[,.]\d$/.test(magnitude)) return { ok: false, error: FREEZER_FORMAT_ERROR };
  if (!/^\d+(?:[,.]\d+)?$/.test(magnitude)) return { ok: false, error: "Ange ett giltigt mätvärde" };
  const resolvedSign = explicitTemperatureSign(raw) ?? sign;
  const value = resolvedSign * Number(magnitude.replace(",", "."));
  if (!Number.isFinite(value)) return { ok: false, error: "Ange ett giltigt mätvärde" };
  return { ok: true, value, sign: resolvedSign, requiresConfirmation: freezer && value > limitMax };
}

export function temperatureText(value: number): string {
  return value.toLocaleString("sv-SE", { maximumFractionDigits: 10 });
}