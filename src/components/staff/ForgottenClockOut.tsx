import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCanEditStamps } from "@/hooks/useCanEditStamps";
import { TimeFixButton } from "@/components/staff/TimeFix";
import { stockholmDay } from "@/lib/forgottenClockOut";
import { svenskTid } from "@/lib/swedishTime";
import { personNameOrder } from "@/lib/timeFixDays";

type Row = { employee_id: string; employee_name: string; store_id: string | null; store_name: string | null; in_entry_id: string; in_at: string; open_break_start: string | null; arbetsdag: string };
export function ForgottenClockOutList({ showEmpty = false }: { showEmpty?: boolean }) {
  const can = useCanEditStamps();
  const q = useQuery({ queryKey: ["open_clock_ins"], enabled: can, refetchInterval: 60_000, queryFn: async () => {
    const { data, error } = await supabase.rpc("open_clock_ins");
    if (error) throw error;
    return (data ?? []) as Row[];
  } });
  if (!can) return null;
  if (q.error) return <p role="alert" className="text-sm text-destructive">Instämplade kunde inte hämtas.</p>;
  if (q.isLoading) return <p role="status">Hämtar instämplade…</p>;
  const today = stockholmDay(new Date()), rows = [...(q.data ?? [])].sort(personNameOrder);
  const now = rows.filter((r) => (r.arbetsdag || stockholmDay(r.in_at)) === today);
  const old = rows.filter((r) => (r.arbetsdag || stockholmDay(r.in_at)) !== today);
  const list = (items: Row[], past: boolean) => <ul className="divide-y divide-border">{items.map((r) => <li key={r.in_entry_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
    <div className="min-w-0 flex-1 break-words text-sm"><p className="font-medium">{r.employee_name}</p><p className="text-muted-foreground">{r.store_name ?? "Arbetsplats saknas"} · in {past ? new Date(r.in_at).toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm", day: "numeric", month: "short" }) + " " : ""}<span className="font-mono tabular-nums">{svenskTid(r.in_at)}</span>{r.open_break_start ? " · på rast" : ""}</p></div>
    <TimeFixButton label="Rätta" employeeId={r.employee_id} employeeName={r.employee_name} day={r.arbetsdag || stockholmDay(r.in_at)} storeId={r.store_id} />
  </li>)}</ul>;
  if (!rows.length && !showEmpty) return null;
  return <section className="mb-4 border-b border-border py-3" aria-label="Instämplade">
    {(now.length > 0 || showEmpty) && <><h2 className="sl-h3">Instämplade just nu ({now.length})</h2>{list(now, false)}{!now.length && <p className="text-sm text-muted-foreground">Ingen är instämplad just nu.</p>}</>}
    {(old.length > 0 || showEmpty) && <><h2 className="sl-h3 mt-2 text-destructive">Glömt att stämpla ut ({old.length})</h2>{list(old, true)}{!old.length && <p className="text-sm text-muted-foreground">Ingen har glömt att stämpla ut.</p>}</>}
  </section>;
}
