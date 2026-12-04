import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export type StampOperation = "clock_in" | "clock_out" | "correct" | "entry" | "day";
export type RetroChange = {
  employee_id: string; day: string; paid: boolean; period: string | null;
  before: { minutes: number; break: number }; after: { minutes: number; break: number };
  hours_diff: number | null; amount_diff: number | null; ob_diff: Record<string, number> | null;
};
export type StampPreview = { changes: RetroChange[]; token: string };

export const normalizeStampReason = (note: string) => note.replace(/\s+/gu, " ").trim();
export const hasStampReason = (note: string) => Array.from(normalizeStampReason(note)).length >= 3;
const requiredReason = (note: string) => {
  if (!hasStampReason(note)) throw new Error("Skriv en orsak (minst 3 tecken)");
  return normalizeStampReason(note);
};

export async function previewStamp(operation: StampOperation, payload: Json, note: string): Promise<StampPreview> {
  const { data, error } = await supabase.rpc("preview_manual_stamp", { _operation: operation, _payload: payload, _note: requiredReason(note) });
  if (error) throw error;
  return data as unknown as StampPreview;
}

export async function saveStamp(operation: StampOperation, payload: Json, note: string, token?: string): Promise<number> {
  const { data, error } = await supabase.rpc("save_manual_stamp", { _operation: operation, _payload: payload, _note: requiredReason(note), _preview_token: token ?? null });
  if (error) throw error;
  return data;
}

export const signedNumber = (n: number, digits = 2) => `${n >= 0 ? "+" : ""}${n.toLocaleString("sv-SE", { maximumFractionDigits: digits })}`;

export function retroMessage(change: RetroChange): string {
  return `Lönen för ${change.period} är redan granskad, exporterad eller låst. ${signedNumber(change.hours_diff ?? 0)} h ≈ ${signedNumber(change.amount_diff ?? 0)} kr läggs som efterjustering på nästa öppna lön.`;
}

/** Older single-entry dialogs also use the protected preview/write path. */
export async function saveSingleStamp(payload: Json, note: string) {
  const preview = await previewStamp("entry", payload, note);
  const paid = preview.changes.filter((c) => c.paid);
  if (paid.length && !window.confirm(paid.map(retroMessage).join("\n\n") + "\n\nBekräftar du efterjusteringen?")) {
    throw new Error("Registreringen avbröts. Ingen stämpling sparades.");
  }
  return saveStamp("entry", payload, note, preview.token);
}