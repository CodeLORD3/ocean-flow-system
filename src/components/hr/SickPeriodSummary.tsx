/**
 * Sjukperiodernas sammanfattning för en person i "Översikt per person":
 * period, antal dagar, karens, dagar med sjuklön, dagar hos Försäkringskassan
 * och läkarintyg. Bara admin/HR (prövas i databasen).
 */
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { IndustryButton, IndustryRow, SectionLabel, StatusLabel } from "@/components/industry";
import { useSetSickMedicalCert, useSetSickProtection, useSickAttestData } from "@/hooks/useSickAttest";
import { SICK_PROTECTION_LABEL, sickDateText, sickPeriodOverviews } from "@/lib/sickAttest";
import { SICK_KARENS_MAX_12M } from "@/lib/sickPay";

const NONE = "ingen";

export function SickPeriodSummary({ employeeId, year }: { employeeId: string; year: number }) {
  const { data, isLoading, error } = useSickAttestData(`${year}-01-01`);
  const cert = useSetSickMedicalCert();
  const protect = useSetSickProtection();
  if (isLoading) return <p role="status" className="ind-muted text-sm">Läser sjukperioder …</p>;
  if (error || !data) return null;
  const periods = sickPeriodOverviews(data, employeeId, year);
  const protection = data.protection.find((p) => p.employee_id === employeeId)?.kind ?? NONE;

  const setProtection = async (kind: string) => {
    try {
      await protect.mutateAsync({ employeeId, kind: kind === NONE ? null : kind });
      toast.success("Markeringen är sparad");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte spara");
    }
  };
  const setCert = async (periodId: string, received: boolean) => {
    try {
      await cert.mutateAsync({ periodId, received });
      toast.success(received ? "Läkarintyg markerat som inlämnat" : "Markeringen för läkarintyg är borttagen");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte spara");
    }
  };

  return (
    <section className="min-w-0 space-y-2" aria-label="Sjukperioder">
      <SectionLabel>Sjukperioder {year}</SectionLabel>
      {periods.length === 0 ? (
        <IndustryRow edge="neutral"><p className="ind-muted text-sm">Ingen sjukperiod {year}.</p></IndustryRow>
      ) : periods.map((p) => (
        <IndustryRow key={p.periodId} edge={p.fkDays > 0 ? "alert" : "accent"}>
          <div className="w-full min-w-0 space-y-1">
            <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
              <p className="break-words text-sm font-medium">
                {sickDateText(p.firstDay)} till {p.lastDay ? sickDateText(p.lastDay) : "tills vidare"}
              </p>
              <div className="flex flex-wrap gap-1">
                <StatusLabel tone={p.karens ? "progress" : "neutral"}>{p.karens ? "Karens: ja" : "Karens: nej"}</StatusLabel>
                {p.fkDays > 0 && <StatusLabel tone="alert">Försäkringskassan</StatusLabel>}
              </div>
            </div>
            <p className="ind-mono break-words text-xs">
              {p.days} {p.days === 1 ? "dag" : "dagar"} · sjuklön dag 1 till 14: {p.sickPayDays} · Försäkringskassan dag 15 och framåt: {p.fkDays}
            </p>
            <p className="ind-muted break-words text-xs">
              {p.karens
                ? `Karensavdrag ${p.karensCount12m} av ${SICK_KARENS_MAX_12M} på 12 månader.`
                : p.karensCount12m >= SICK_KARENS_MAX_12M ? `Ingen karens: ${SICK_KARENS_MAX_12M} karensavdrag redan gjorda på 12 månader.` : "Ingen karens."}
              {p.fkDeadline ? ` Anmäl till Försäkringskassan senast ${sickDateText(p.fkDeadline)}.` : ""}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs">
                Läkarintyg: {p.certReceived ? "inlämnat" : p.certFrom ? `krävs från dag 8 (${sickDateText(p.certFrom)}), inte inlämnat` : "krävs inte, perioden är kortare än 8 dagar"}
              </p>
              {(p.certFrom || p.certReceived) && (
                <IndustryButton variant="ghost" disabled={cert.isPending} onClick={() => setCert(p.periodId, !p.certReceived)}>
                  {p.certReceived ? "Ångra markeringen" : "Markera läkarintyg inlämnat"}
                </IndustryButton>
              )}
            </div>
          </div>
        </IndustryRow>
      ))}
      <div className="max-w-xs">
        <SectionLabel>Högriskskydd</SectionLabel>
        <Select value={protection} onValueChange={setProtection} disabled={protect.isPending}>
          <SelectTrigger className="w-full" aria-label="Högriskskydd"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>Ingen markering</SelectItem>
            {Object.entries(SICK_PROTECTION_LABEL).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
          </SelectContent>
        </Select>
        <p className="ind-muted mt-1 text-xs">Bara en markering. Karens och sjuklön räknas inte om av den.</p>
      </div>
    </section>
  );
}
