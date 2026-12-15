import { SectionLabel } from "@/components/industry";
import { AbsenceSummaryCard } from "@/components/staff/AbsenceSummaryCard";
import { useOwnAbsenceSummary } from "@/hooks/useOwnAbsence";

/** Den inloggades egen sammanställning. Månaden följer veckan som visas. */
export function OwnAbsenceSummary({ anchor }: { anchor: string }) {
  const year = Number(anchor.slice(0, 4));
  const month = Number(anchor.slice(5, 7));
  const { summary, compBalanceMinutes, isLoading, error } = useOwnAbsenceSummary(year, month);
  const monthLabel = new Date(`${anchor.slice(0, 7)}-15T12:00:00`).toLocaleDateString("sv-SE", { month: "long" });
  return <section className="min-w-0 space-y-2" aria-label="Min frånvaro i siffror">
    <SectionLabel>Min frånvaro i siffror</SectionLabel>
    {isLoading ? <p role="status" className="ind-muted text-sm">Hämtar sammanställning …</p> :
      error ? <p role="alert" className="text-sm text-destructive">Sammanställningen kunde inte hämtas.</p> :
      summary ? <AbsenceSummaryCard summary={summary} compBalanceMinutes={compBalanceMinutes} monthLabel={monthLabel} year={year} /> : null}
    <p className="ind-muted text-xs">Månaden följer veckan du visar. Del av dag räknas proportionerligt.</p>
  </section>;
}
