import { supabase } from "@/integrations/supabase/client";

export const LOT_HOLD_HINT = "Stäng avvikelsen under Egenkontroll → Avvikelser för att häva spärren.";

/** Gör databasens spärrmeddelande begripligt för personalen. Andra fel lämnas orörda. */
export function lotHoldMessage(error: unknown, fallback = "Något gick fel"): string {
  const msg = String((error as any)?.message ?? error ?? "").trim();
  if (!msg) return fallback;
  if (/spärrat av öppen HACCP-avvikelse/i.test(msg)) return `${msg} Partiet får inte säljas, plockas, flyttas eller märkas. ${LOT_HOLD_HINT}`;
  const pick = msg.match(/Plockningen kräver ett HACCP-spärrat parti\. Endast ([\d.,]+) kg ospärrat lager finns\./i);
  if (pick) return `Det finns bara ${pick[1].replace(".", ",")} kg ospärrat lager. Resten är spärrat av en öppen HACCP-avvikelse och kan inte plockas. ${LOT_HOLD_HINT}`;
  if (/Ogiltigt parti för etiketten/i.test(msg)) return "Partiet på etiketten finns inte eller hör inte till varan. Välj partiet på nytt.";
  return msg;
}

/** Stoppar en åtgärd i appen innan den skickas, med samma spärrregel som databasen. */
export async function assertLotUsable(lotId: string | null | undefined): Promise<void> {
  if (!lotId) return;
  const { data, error } = await supabase.rpc("lot_haccp_block_reason", { _lot_id: lotId });
  if (error) throw error;
  if (data) throw new Error(lotHoldMessage({ message: data }));
}
