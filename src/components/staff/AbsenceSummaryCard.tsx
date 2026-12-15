import { formatAbsenceNumber, formatCompHours, type AbsenceSummary } from "@/lib/ownAbsence";

/** Sammanställning av godkänd frånvaro: vald månad och hela året, plus komp. */
export function AbsenceSummaryCard({ summary, compBalanceMinutes, monthLabel, year }: {
  summary: AbsenceSummary; compBalanceMinutes: number | null; monthLabel: string; year: number;
}) {
  const compValue = (days: number, hours: number) => (hours > 0 ? `${formatAbsenceNumber(hours)} h` : `${formatAbsenceNumber(days)} d`);
  const rows: [string, string, string][] = [
    ["Sjukdagar", formatAbsenceNumber(summary.sick.month), formatAbsenceNumber(summary.sick.year)],
    ["Semesterdagar", formatAbsenceNumber(summary.vacation.month), formatAbsenceNumber(summary.vacation.year)],
    ...summary.others.map((row): [string, string, string] => [`${row.label}, dagar`, formatAbsenceNumber(row.daysMonth), formatAbsenceNumber(row.daysYear)]),
    ["Uttagen kompledighet", compValue(summary.comp.daysMonth, summary.comp.hoursMonth), compValue(summary.comp.daysYear, summary.comp.hoursYear)],
  ];
  return <div className="min-w-0 rounded-md border border-border bg-card p-3">
    <table className="w-full table-fixed text-sm" aria-label="Sammanställning av frånvaro">
      <thead>
        <tr className="text-xs text-muted-foreground">
          <th className="w-1/2 pb-1 text-left font-medium">Godkänd frånvaro</th>
          <th className="pb-1 text-right font-medium">{monthLabel}</th>
          <th className="pb-1 text-right font-medium">{year}</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map(([label, month, total]) => <tr key={label}>
          <th scope="row" className="break-words py-1.5 text-left font-normal">{label}</th>
          <td className="py-1.5 text-right font-mono tabular-nums">{month}</td>
          <td className="py-1.5 text-right font-mono tabular-nums">{total}</td>
        </tr>)}
      </tbody>
    </table>
    <p className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-border pt-2 text-sm">
      <span>Kompsaldo just nu</span>
      <span className="font-mono tabular-nums">{compBalanceMinutes === null ? "Inget saldo registrerat" : formatCompHours(compBalanceMinutes)}</span>
    </p>
  </div>;
}
