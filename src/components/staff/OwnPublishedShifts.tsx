import { SectionLabel } from "@/components/industry";
import { ownShiftsOutsideStore, useOwnPublishedShifts } from "@/hooks/useOwnPublishedShifts";

export function OwnPublishedShifts({ from, to, title = "Dina publicerade pass", outsideStoreId = null }: {
  from: string; to: string; title?: string; outsideStoreId?: string | null;
}) {
  const query = useOwnPublishedShifts(from, to);
  const rows = ownShiftsOutsideStore(query.data ?? [], outsideStoreId);
  if (outsideStoreId && !rows.length && !query.isLoading && !query.error) return null;
  return <section className="min-w-0 space-y-2" aria-label={title}>
    <SectionLabel>{title}</SectionLabel>
    {query.isLoading ? <p role="status" className="text-sm text-muted-foreground">Hämtar dina pass …</p> :
      query.error ? <p role="alert" className="text-sm text-destructive">Dina pass kunde inte hämtas.</p> :
      !rows.length ? <p className="text-sm text-muted-foreground">Inga publicerade pass.</p> :
      <ul className="divide-y divide-border">
        {rows.map(shift => <li key={shift.id} className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
          <div className="min-w-0 flex-1">
            <p className="break-words text-sm font-medium">{shift.store_name}</p>
            <p className="text-sm text-muted-foreground">{new Date(`${shift.date}T12:00:00`).toLocaleDateString("sv-SE", { weekday: "long", day: "numeric", month: "long" })}</p>
          </div>
          <span className="shrink-0 font-mono text-sm tabular-nums">{shift.start_time.slice(0, 5)}–{shift.end_time.slice(0, 5)}</span>
        </li>)}
      </ul>}
  </section>;
}