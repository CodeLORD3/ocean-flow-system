export const RETRO_STATUS_LABEL: Record<string, string> = {
  pending_attest: "Väntar på attest",
  attested: "Attesterad – läggs på nästa lön",
  included: "Attesterad och inkluderad",
  rejected: "Avslagen – tas inte med i lönen",
};

export const APPROVAL_LABEL: Record<string, string> = {
  pending: "Väntar på godkännande",
  approved: "Godkänd",
  rejected: "Avslagen",
};

/** Bara attesterade efterjusteringar får gå till lön. */
export const retroPayable = (status: string) => status === "attested";
export const retroPendingCount = (rows: { status: string }[]) => rows.filter((r) => r.status === "pending_attest").length;

/** "Fredag 4 december 2026" */
export function weekdayDate(day: string) {
  const s = new Date(day + "T12:00:00Z").toLocaleDateString("sv-SE", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Stockholm" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
