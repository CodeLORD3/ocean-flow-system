import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCanEditStamps } from "@/hooks/useCanEditStamps";
import { TimeFixButton } from "@/components/staff/TimeFix";
import { personNameOrder } from "@/lib/timeFixDays";

export function ManualClockInPanel() {
  const can = useCanEditStamps();
  const q = useQuery({ queryKey: ["scheduled_not_clocked_in"], enabled: can, refetchInterval: 60_000, queryFn: async () => {
    const { data, error } = await supabase.rpc("scheduled_not_clocked_in");
    if (error) throw error;
    return data ?? [];
  } });
  if (!can) return null;
  const missing = [...(q.data ?? [])].sort(personNameOrder);
  return <section className="mb-4 border-b border-border py-3" aria-label="Inte instämplade">
    <h2 className="sl-h3">Inte instämplade idag ({missing.length})</h2>
    {q.error && <p role="alert" className="text-sm text-destructive">Listan kunde inte hämtas.</p>}
    {!q.isLoading && !q.error && !missing.length && <p className="text-sm text-muted-foreground">Ingen saknar instämpling idag.</p>}
    <ul className="divide-y divide-border">{missing.map((m) => <li key={m.shift_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
      <div className="min-w-0 flex-1 break-words text-sm"><p className="font-medium">{m.employee_name}</p><p className="text-muted-foreground">{m.store_name ?? "Arbetsplats saknas"} · <span className="font-mono tabular-nums">{m.start_time.slice(0, 5)}–{m.end_time.slice(0, 5)}</span></p></div>
      <TimeFixButton label="Stämpla in" clockIn employeeId={m.employee_id} employeeName={m.employee_name} storeId={m.store_id} day={m.date} />
    </li>)}</ul>
  </section>;
}
