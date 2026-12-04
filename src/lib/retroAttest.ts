export const RETRO_STATUS_LABEL: Record<string, string> = {
  pending_attest: "Väntar på attest",
  attested: "Attesterad – läggs på nästa lön",
  included: "Attesterad och inkluderad",
  rejected: "Avslagen – tas inte med i lönen",
};

/** Bara attesterade efterjusteringar får gå till lön. */
export const retroPayable = (status: string) => status === "attested";
export const retroPendingCount = (rows: { status: string }[]) => rows.filter((r) => r.status === "pending_attest").length;
