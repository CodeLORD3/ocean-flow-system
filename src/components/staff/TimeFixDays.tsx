import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { stockholmDay, toLocalInput } from "@/lib/forgottenClockOut";
import { daysInMonth, fixDayFlags, type FixDayData } from "@/lib/timeFixDays";
import { TYPE_LABEL } from "@/lib/timeEntries";

export function TimeFixDays({ employeeId, day, onSelect }: { employeeId: string; day: string; onSelect: (day: string) => void }) {
  const [month, setMonth] = useState(day.slice(0, 7));
  useEffect(() => { setMonth(day.slice(0, 7)); }, [day]);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["time_fix_month", employeeId, month], retry: false, queryFn: async () => {
    const days = daysInMonth(month);
    const result: { day: string; data: FixDayData }[] = [];
    // Reuse the existing protected day reader; bound concurrency and cache each day.
    for (let i = 0; i < days.length; i += 4) {
      result.push(...await Promise.all(days.slice(i, i + 4).map(async (date) => ({ day: date, data: await qc.fetchQuery({
        queryKey: ["time_fix_day", employeeId, date], staleTime: 30_000, queryFn: async () => {
          const { data, error } = await supabase.rpc("manual_stamp_day_view", { _employee: employeeId, _day: date });
          if (error) throw error;
          if (!data) throw new Error("Dagens tider kunde inte hämtas.");
          return data as unknown as FixDayData;
        },
      }) }))));
    }
    return result;
  } });
  const shiftMonth = (by: number) => {
    const [y, m] = month.split("-").map(Number);
    setMonth(new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7));
  };
  const relevant = q.data?.filter((r) => r.data.shifts.length || r.data.entries.length) ?? [];
  return <section className="min-w-0 space-y-3" aria-label="Personens dagar">
    <h2 className="text-sm font-semibold">Pass och stämplingar</h2>
    <div className="flex min-w-0 items-center gap-2">
      <Button variant="outline" size="icon" className="h-12 w-12 shrink-0" aria-label="Föregående månad" title="Föregående månad" onClick={() => shiftMonth(-1)}><ChevronLeft className="h-4 w-4" /></Button>
      <Input type="month" aria-label="Visa månad" className="h-12 min-w-0 flex-1" value={month} onChange={(e) => { if (daysInMonth(e.target.value).length) setMonth(e.target.value); }} />
      <Button variant="outline" size="icon" className="h-12 w-12 shrink-0" aria-label="Nästa månad" title="Nästa månad" onClick={() => shiftMonth(1)}><ChevronRight className="h-4 w-4" /></Button>
    </div>
    {q.isLoading && <p role="status">Hämtar personens dagar…</p>}
    {q.error && <p role="alert" className="text-sm text-destructive">{q.error.message}<Button variant="ghost" onClick={() => void q.refetch()}>Försök igen</Button></p>}
    {!q.isLoading && !q.error && !relevant.length && <p className="text-sm text-muted-foreground">Inga pass eller stämplingar den här månaden. Välj valfri dag nedan.</p>}
    <ul className="max-h-80 divide-y divide-border overflow-y-auto">{relevant.map((row) => {
      const flags = fixDayFlags(row.data, row.day);
      const issue = flags.some((f) => f !== "Pågår");
      return <li key={row.day}><Button variant="ghost" aria-pressed={day === row.day} className={`h-auto mob:h-auto min-h-14 w-full justify-start whitespace-normal border-l-4 px-3 py-3 text-left ${issue ? "border-destructive" : "border-transparent"} ${day === row.day ? "bg-muted" : ""}`} onClick={() => onSelect(row.day)}>
        <span className="min-w-0 space-y-1 break-words">
          <span className="block font-semibold">{new Date(`${row.day}T12:00:00Z`).toLocaleDateString("sv-SE", { weekday: "short", day: "numeric", month: "long" })}</span>
          <span className="block text-xs text-muted-foreground">Schema: {row.data.shifts.map((s) => `${s.start_time.slice(0, 5)}–${s.end_time.slice(0, 5)} · rast ${s.break_minutes ?? 0} min`).join(" / ") || "Inget pass"}</span>
          <span className="block text-xs font-mono tabular-nums">{row.data.entries.map((e) => `${TYPE_LABEL[e.type]} ${toLocalInput(e.occurred_at).slice(11, 16)}`).join(" · ") || "Ingen stämpling"}</span>
          {flags.length > 0 && <span className={`block text-xs font-semibold ${issue ? "text-destructive" : "text-muted-foreground"}`}>{flags.join(" · ")}</span>}
          {row.day > stockholmDay(new Date()) && <span className="block text-xs text-muted-foreground">Kommande pass</span>}
        </span>
      </Button></li>;
    })}</ul>
  </section>;
}