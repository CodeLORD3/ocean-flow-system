export type HaccpStatus = { required: boolean; signed: boolean; klar: boolean };
export type HaccpAutoStatus = "ok" | "saknas" | "avvikelse" | "inget_idag";
export interface HaccpSection {
  nyckel: string;
  rubrik: string;
  auto_status: HaccpAutoStatus;
  auto_rader: Record<string, any>[];
  reviewed: boolean;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  comment: string | null;
}
export interface HaccpDay {
  store_id: string;
  day: string;
  status: "oppen" | "signerad";
  sections: HaccpSection[];
  signed_by_name: string | null;
  signed_at: string | null;
  can_see_history: boolean;
  can_manage_settings: boolean;
  required: boolean;
  settings: { required: boolean; from: string | null; covers: string[] };
}
export const haccpToday = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm" });
export const haccpBlocked = (status: HaccpStatus | null | undefined) => status?.required === true && status.signed === false;
export const haccpCommentRequired = (s: HaccpSection) => s.auto_status === "saknas" || s.auto_status === "avvikelse";
export const haccpRemaining = (day: HaccpDay) => day.sections.filter(s => !s.reviewed);
export const HACCP_BLOCK_MESSAGE = "HACCP-journalen för i dag är inte signerad. Dagsrapporten kan sparas först när journalen är genomgången och signerad.";
export const haccpTime = (value: string | null) => value ? new Date(value).toLocaleString("sv-SE", { timeZone: "Europe/Stockholm", dateStyle: "short", timeStyle: "short" }) : "";
/** datetime-local is a Swedish wall-clock time, regardless of the device timezone. */
export function haccpStockholmIso(value: string): string {
  const target = Date.parse(`${value}:00Z`);
  if (!Number.isFinite(target)) throw new Error("Ange ett giltigt datum och klockslag");
  let timestamp = target;
  for (let i = 0; i < 3; i++) {
    const parts = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date(timestamp));
    const get = (name: string) => parts.find(p => p.type === name)?.value;
    const local = Date.parse(`${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}:${get("second")}Z`);
    const delta = target - local;
    if (delta === 0) return new Date(timestamp).toISOString();
    timestamp += delta;
  }
  throw new Error("Klockslaget finns inte vid övergången till sommartid");
}