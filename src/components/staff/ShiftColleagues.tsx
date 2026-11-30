import { Users } from "lucide-react";
import { SectionLabel } from "@/components/industry";
import { useShiftColleagues } from "@/hooks/useShiftColleagues";
import { todayColleagueGroups, workplaceToday, type ShiftColleague } from "@/lib/shiftColleagues";

export function ColleagueList({ rows }: { rows: ShiftColleague[] }) {
  return <ul className="divide-y divide-border">
    {rows.map((row, index) => <li key={`${row.name}:${row.start_time}:${index}`} className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 ${row.is_self ? "text-primary" : "text-foreground"}`}>
      <div className="min-w-0 flex-1 break-words text-sm"><span className="font-medium">{row.name}</span>{row.is_self && <span className="ml-2 text-xs max-md:text-sm font-semibold">Du</span>}<p className="text-xs max-md:text-sm text-muted-foreground">{row.shift_type}</p></div>
      <span className="shrink-0 font-mono text-sm tabular-nums">{row.start_time.slice(0, 5)}–{row.end_time.slice(0, 5)}</span>
    </li>)}
  </ul>;
}

export function ShiftColleaguesPanel({ framed = true }: { framed?: boolean }) {
  const today = workplaceToday();
  const query = useShiftColleagues();
  const groups = todayColleagueGroups(query.data ?? [], today);
  if (!groups.length) return null;
  return <section className="space-y-3 border-b border-border pb-4" aria-label="Idag jobbar du med">
    <div className="flex items-center gap-2"><Users className="h-4 w-4 text-primary" /><SectionLabel>Idag jobbar du med</SectionLabel></div>
    <div className="space-y-3">
      {groups.map(group => <article key={`${group.date}:${group.storeId}`} className={framed ? "min-w-0 rounded-md border border-border bg-card p-3" : "min-w-0 border-b border-border py-3"}>
        <h3 className="break-words text-base font-semibold">{group.storeName}</h3>
        <p className="mb-1 font-mono text-xs max-md:text-sm tabular-nums text-muted-foreground">{group.rows.filter(row => row.is_self).map(row => `${row.start_time.slice(0, 5)}–${row.end_time.slice(0, 5)}`).join(" · ")}</p>
        <ColleagueList rows={group.rows} />
      </article>)}
    </div>
  </section>;
}