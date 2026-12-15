import { SectionLabel } from "@/components/industry";
import { ownShiftsOutsideStore, useOwnPublishedShifts } from "@/hooks/useOwnPublishedShifts";
import { useOwnAbsenceMarks } from "@/hooks/useOwnAbsence";
import { OwnAbsenceLabels } from "@/components/staff/OwnAbsenceLabels";
import { shiftStruckByAbsence } from "@/lib/ownAbsence";

const longDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("sv-SE", { weekday: "long", day: "numeric", month: "long" });

export function OwnPublishedShifts({ from, to, title = "Dina publicerade pass", outsideStoreId = null, showAbsence = false }: {
  from: string; to: string; title?: string; outsideStoreId?: string | null;
  /** Visar den inloggades egen frånvaro. Bara för personens eget schema. */
  showAbsence?: boolean;
}) {
  const query = useOwnPublishedShifts(from, to);
  const { marks, cancelledByDate } = useOwnAbsenceMarks(from, to, showAbsence);
  const rows = ownShiftsOutsideStore(query.data ?? [], outsideStoreId);
  const absenceOnly = showAbsence ? [...marks.keys()].filter((date) => !rows.some((shift) => shift.date === date)).sort() : [];
  if (outsideStoreId && !rows.length && !query.isLoading && !query.error) return null;
  return <section className="min-w-0 space-y-2" aria-label={title}>
    <SectionLabel>{title}</SectionLabel>
    {query.isLoading ? <p role="status" className="text-sm text-muted-foreground">Hämtar dina pass …</p> :
      query.error ? <p role="alert" className="text-sm text-destructive">Dina pass kunde inte hämtas.</p> :
      !rows.length && !absenceOnly.length ? <p className="text-sm text-muted-foreground">Inga publicerade pass.</p> :
      <ul className="divide-y divide-border">
        {rows.map(shift => {
          const absence = showAbsence ? marks.get(shift.date) ?? [] : [];
          const struck = shiftStruckByAbsence(absence);
          return <li key={shift.id} className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
            <div className="min-w-0 flex-1">
              <p className={`break-words text-sm font-medium ${struck ? "text-muted-foreground line-through" : ""}`}>{shift.store_name}</p>
              <p className="text-sm text-muted-foreground">{longDate(shift.date)}</p>
              {absence.length > 0 && <div className="mt-1"><OwnAbsenceLabels marks={absence} /></div>}
            </div>
            <span className={`shrink-0 font-mono text-sm tabular-nums ${struck ? "text-muted-foreground line-through" : ""}`}>{shift.start_time.slice(0, 5)}–{shift.end_time.slice(0, 5)}</span>
          </li>;
        })}
        {absenceOnly.map(date => <li key={`absence:${date}`} className="min-w-0 space-y-1 py-3">
          <p className="text-sm text-muted-foreground">{longDate(date)}</p>
          {(cancelledByDate.get(date) ?? []).map(shift => <p key={shift.id} className="break-words font-mono text-sm tabular-nums text-muted-foreground line-through">
            {shift.start_time.slice(0, 5)}–{shift.end_time.slice(0, 5)} · {shift.store_name}
          </p>)}
          {(cancelledByDate.get(date)?.length ?? 0) > 0 && <p className="text-xs text-muted-foreground">Avbokat pass</p>}
          <OwnAbsenceLabels marks={marks.get(date) ?? []} />
        </li>)}
      </ul>}
  </section>;
}
