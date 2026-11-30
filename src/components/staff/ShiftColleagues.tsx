import { Users } from "lucide-react";
import { IndustryButton, SectionLabel } from "@/components/industry";
import { useShiftColleagues } from "@/hooks/useShiftColleagues";
import { groupShiftColleagues, workplaceToday, type ShiftColleague } from "@/lib/shiftColleagues";

export function ColleagueList({ rows }: { rows: ShiftColleague[] }) {
  return <ul className="divide-y divide-border">
    {rows.map((row, index) => <li key={`${row.name}:${row.start_time}:${index}`} className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 ${row.is_self ? "text-primary" : "text-foreground"}`}>
      <div className="min-w-0 flex-1 break-words text-sm"><span className="font-medium">{row.name}</span>{row.is_self && <span className="ml-2 text-xs font-semibold">Du</span>}<p className="text-xs text-muted-foreground">{row.shift_type}</p></div>
      <span className="shrink-0 font-mono text-sm tabular-nums">{row.start_time.slice(0, 5)}–{row.end_time.slice(0, 5)}</span>
    </li>)}
  </ul>;
}

export function ShiftColleaguesPanel({ manager = false, framed = true }: { manager?: boolean; framed?: boolean }) {
  const today = workplaceToday();
  const query = useShiftColleagues(today, today, manager, !manager);
  const groups = groupShiftColleagues(query.data ?? []);
  const nextDate = groups[0]?.date;
  const heading = manager ? "Idag på plats" : nextDate && nextDate !== today ? `Nästa pass: ${new Date(`${nextDate}T12:00:00`).toLocaleDateString("sv-SE", { weekday: "short", day: "numeric", month: "short" })}` : "Idag jobbar du med";
  return <section className="space-y-3 border-b border-border pb-4" aria-label={manager ? "Idag på plats" : "Vem jobbar jag med?"}>
    <div className="flex items-center gap-2"><Users className="h-4 w-4 text-primary" /><SectionLabel>{heading}</SectionLabel></div>
    {query.isPending ? <p className="text-sm text-muted-foreground">Hämtar publicerade pass…</p> : query.isError ? <div className="flex flex-wrap items-center gap-2"><p className="text-sm text-destructive">Kunde inte hämta kollegorna.</p><IndustryButton variant="secondary" onClick={() => void query.refetch()}>Försök igen</IndustryButton></div> : !groups.length ? <p className="text-sm text-muted-foreground">{manager ? "Inga publicerade pass idag i dina enheter." : "Du har inga kommande publicerade pass."}</p> : <div className={manager ? "grid gap-3 md:grid-cols-2 xl:grid-cols-3" : "space-y-3"}>
      {groups.map(group => <article key={`${group.date}:${group.storeId}`} className={framed ? "min-w-0 rounded-md border border-border bg-card p-3" : "min-w-0 border-b border-border py-3"}>
        <h3 className="break-words text-base font-semibold">{group.storeName}</h3>
        {!manager && <p className="mb-1 font-mono text-xs tabular-nums text-muted-foreground">{group.rows.filter(row => row.is_self).map(row => `${row.start_time.slice(0, 5)}–${row.end_time.slice(0, 5)}`).join(" · ")}</p>}
        <ColleagueList rows={group.rows} />
      </article>)}
    </div>}
  </section>;
}