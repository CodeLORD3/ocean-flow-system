/**
 * Etikettformat för Zebra ZD421: 104 × 159, 102 × 105 och 102 × 182 mm.
 * Valet sparas av etikettverktyget som fältet
 * "format" i inställningen "foretag" (label_settings, eller webbläsarens
 * lagring i fristående läge). Saknas valet gäller DYMO 104 × 159 mm.
 */
export type LabelFormatId = "dymo-104x159" | "brother-102x105" | "zebra-102x182";

export interface LabelFormat {
  id: LabelFormatId;
  name: string;
  widthMm: number;
  heightMm: number;
}

export const LABEL_FORMATS: Record<LabelFormatId, LabelFormat> = {
  "dymo-104x159": { id: "dymo-104x159", name: "DYMO S0904980, 104 × 159 mm", widthMm: 104, heightMm: 159 },
  "brother-102x105": { id: "brother-102x105", name: "Brother 102 × 105 mm (Tingstad)", widthMm: 102, heightMm: 105 },
  "zebra-102x182": { id: "zebra-102x182", name: "102 × 182 mm", widthMm: 102, heightMm: 182 },
};

export const DEFAULT_LABEL_FORMAT_ID: LabelFormatId = "dymo-104x159";
/** Nyckeln etikettverktyget använder i fristående läge. */
export const STANDALONE_STORAGE_KEY = "etiketter-ql800-v2";

/** Innehållsytan alla PDF-etiketter läggs ut för: 102 × 105 mm med 4 mm marginal, uppifrån. */
export const LAYOUT_W = 102;
export const LAYOUT_H = 105;
export const LAYOUT_MARGIN = 4;

export function labelFormat(id: unknown): LabelFormat {
  return typeof id === "string" && id in LABEL_FORMATS ? LABEL_FORMATS[id as LabelFormatId] : LABEL_FORMATS[DEFAULT_LABEL_FORMAT_ID];
}

export const formatMm = (f: LabelFormat) => `${f.widthMm} × ${f.heightMm} mm`;

function standaloneFormat(): unknown {
  try {
    return JSON.parse(globalThis.localStorage?.getItem(STANDALONE_STORAGE_KEY) || "{}")?.format;
  } catch {
    return undefined;
  }
}

/** Läser valt format som värdsidan läser inställningarna åt etikettverktyget; DYMO som reserv. */
export async function readLabelFormat(): Promise<LabelFormat> {
  try {
    const { supabase } = await import("@/integrations/supabase/client");
    const { data, error } = await supabase.from("label_settings").select("value").eq("key", "foretag").maybeSingle();
    const value = data?.value as { format?: unknown } | null;
    if (!error && value?.format) return labelFormat(value.format);
  } catch {
    /* reserv nedan */
  }
  return labelFormat(standaloneFormat());
}
