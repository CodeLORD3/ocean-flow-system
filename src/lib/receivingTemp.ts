import { supabase } from "@/integrations/supabase/client";

/**
 * Mottagningstemperatur vid ankomst.
 * Färsk fisk och färska fiskeriprodukter ska hålla issmältande temperatur,
 * 0 till 2 grader. Fryst vara ska hålla minus 18 grader eller kallare.
 * Ett värde utanför gränsen kräver orsak och blir en avvikelse.
 */
export const FRESH_TEMP_MAX = 2;
export const FRESH_TEMP_MIN = -1;
export const FROZEN_TEMP_MAX = -18;

/** Levande skaldjur ska hållas vid liv, inte iskylt — därför ingen gräns. */
export const LIVE_TEMP_MAX = 8;
export type TempMode = "fersk" | "fryst" | "levande";

export function tempOutOfRange(value: number | null, mode: TempMode): boolean {
  if (value === null || Number.isNaN(value)) return false;
  if (mode === "fryst") return value > FROZEN_TEMP_MAX;
  if (mode === "levande") return value > LIVE_TEMP_MAX || value < 0;
  return value > FRESH_TEMP_MAX || value < FRESH_TEMP_MIN;
}

export function tempLimitText(mode: TempMode): string {
  if (mode === "fryst") return `högst ${FROZEN_TEMP_MAX} grader`;
  if (mode === "levande") return `0 till ${LIVE_TEMP_MAX} grader, hålls levande`;
  return `${FRESH_TEMP_MIN} till ${FRESH_TEMP_MAX} grader`;
}

/** Varifrån mottagningstemperaturen kommer. "Inte dokumenterad" används bara för äldre, efterregistrerade värden. */
export const RECEIVING_TEMP_SOURCES = ["Termometer vid mottagning", "Följesedel", "Pappersjournal"] as const;

const stockholmDay = (iso: string) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm" }).format(new Date(iso));

/**
 * Efterregistrerad: mättiden är okänd, eller temperaturen registrerades i systemet en senare dag
 * (svensk tid) än den mättes. Samma regel som databasens receiving_temp_late.
 */
export function receivingTempLate(measuredAt: string | null | undefined, recordedAt: string | null | undefined): boolean {
  if (!measuredAt) return true;
  if (!recordedAt) return false;
  return stockholmDay(recordedAt) > stockholmDay(measuredAt);
}

/** Nu som värde för ett datetime-local-fält i svensk tid. */
export function nowLocalInput(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .format(new Date()).replace(" ", "T");
}

export function parseTemp(raw: string): number | null {
  const t = raw.trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/**
 * Sparar mottagningstemperaturen på partiet och skapar en avvikelse när
 * värdet ligger utanför gränsen. Orsaken sparas på partiet så att den följer
 * med spårbarheten, inte bara avvikelseloggen.
 */
export async function saveReceivingTemperature(input: {
  lotId: string;
  lotNumber?: string | null;
  productName?: string | null;
  tempC: number;
  mode: TempMode;
  reason?: string | null;
  /** När temperaturen mättes (ISO). Krävs. */
  measuredAt: string;
  /** Varifrån värdet kommer, t.ex. termometer vid mottagning. Krävs. */
  source: string;
}): Promise<{ deviation: boolean }> {
  const breach = tempOutOfRange(input.tempC, input.mode);
  if (!input.measuredAt || !input.source?.trim()) throw new Error("Ange mättid och källa för mottagningstemperaturen.");

  const { error } = await supabase
    .from("lots")
    .update({
      receiving_temp_c: input.tempC,
      receiving_temp_measured_at: input.measuredAt,
      receiving_temp_source: input.source,
      receiving_temp_deviation_reason: breach ? (input.reason || null) : null,
    })
    .eq("id", input.lotId);
  if (error) throw error;

  if (breach) {
    const { data: staff } = await supabase
      .from("staff")
      .select("id")
      .eq("user_id", (await supabase.auth.getUser()).data.user?.id ?? "")
      .maybeSingle();

    const { error: devError } = await supabase.from("deviations").insert({
      source: "receiving_temp",
      source_id: input.lotId,
      title: `Mottagningstemperatur ${input.lotNumber ?? ""}`.trim(),
      description:
        `${input.productName ?? "Parti"} mottogs vid ${input.tempC} grader, gränsen är ${tempLimitText(input.mode)}.` +
        (input.reason ? ` Orsak: ${input.reason}` : ""),
      immediate_action: input.reason || null,
      created_by: (staff as any)?.id ?? null,
    });
    if (devError) throw devError;
  }

  return { deviation: breach };
}
