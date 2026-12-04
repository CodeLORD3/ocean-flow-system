import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCanEditStamps } from "@/hooks/useCanEditStamps";
import { svenskDatum } from "@/lib/swedishTime";
import { TYPE_LABEL } from "@/lib/timeEntries";
import { signedNumber } from "@/lib/manualStampRetro";
import { RETRO_STATUS_LABEL } from "@/lib/retroAttest";

type Entry = { id: string; type: keyof typeof TYPE_LABEL; at: string };
function entriesLabel(entries: unknown) {
  return (entries as Entry[]).map((e) => `${TYPE_LABEL[e.type] ?? e.type} ${new Date(e.at).toLocaleTimeString("sv-SE", { timeZone: "Europe/Stockholm", hour: "2-digit", minute: "2-digit" })}`).join(" · ") || "Ingen stämpling";
}

export function ManualStampAudit({ employeeId, adjustmentsOnly = false }: { employeeId?: string; adjustmentsOnly?: boolean }) {
  const can = useCanEditStamps();
  const [period, setPeriod] = useState("");
  const [person, setPerson] = useState("");
  const q = useQuery({ queryKey: ["manual_stamp_audit", employeeId, period], enabled: can, queryFn: async () => {
    const all = [];
    for (let offset = 0; ; offset += 500) {
      let query = supabase.from("manual_stamp_audit").select("*").order("created_at", { ascending: false }).order("id").range(offset, offset + 499);
      if (employeeId) query = query.eq("employee_id", employeeId);
      // Payroll months end on the 15th, not the final calendar day.
      if (period) {
        const [y, m] = period.split("-").map(Number);
        const prev = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
        query = query.gte("work_day", `${prev}-16`).lte("work_day", `${period}-15`);
      }
      const { data, error } = await query;
      if (error) throw error;
      all.push(...(data ?? []));
      if ((data ?? []).length < 500) break;
    }
    const ids = [...new Set(all.flatMap((a) => [a.employee_id, a.created_by].filter((v): v is string => Boolean(v))))];
    const { data: employees } = await supabase.from("employees").select("id,first_name,last_name").in("id", ids);
    const { data: actors } = await supabase.from("staff").select("user_id,first_name,last_name").in("user_id", ids);
    const names = new Map([...(employees ?? []).map((e) => [e.id, `${e.first_name} ${e.last_name}`] as const), ...(actors ?? []).filter((s) => s.user_id).map((s) => [s.user_id, `${s.first_name} ${s.last_name}`] as const)]);
    const retro = [];
    for (let offset = 0; ; offset += 500) {
      let query = supabase.from("payroll_retro_adjustments").select("*").order("id").range(offset, offset + 499);
      if (employeeId) query = query.eq("employee_id", employeeId);
      const { data, error } = await query;
      if (error) throw error;
      retro.push(...(data ?? []));
      if ((data ?? []).length < 500) break;
    }
    const periodIds = [...new Set(retro.flatMap((r) => [r.original_period_id, r.included_period_id].filter((id): id is string => Boolean(id))))];
    const { data: periods } = await supabase.from("payroll_periods").select("id,period").in("id", periodIds);
    return { all, names, retro: new Map(retro.map((r) => [r.audit_id, r])), periods: new Map((periods ?? []).map((p) => [p.id, p.period])) };
  } });
  if (!can) return null;
  const rows = q.data?.all.filter((a) => (!adjustmentsOnly || q.data?.retro.has(a.id)) && (!person || (q.data?.names.get(a.employee_id) ?? "").toLowerCase().includes(person.toLowerCase()))) ?? [];
  return <section className="space-y-3" aria-label={adjustmentsOnly ? "Efterjusteringar" : "Ändringslogg"}>
    <div className="flex flex-wrap gap-3">
      <Label className="space-y-1">Löneperiod<Input aria-label="Löneperiod" type="month" value={period} onChange={(e) => setPeriod(e.target.value)} className="min-h-11" /></Label>
      {!employeeId && <Label className="min-w-0 flex-1 space-y-1">Person<Input aria-label="Filtrera person" value={person} onChange={(e) => setPerson(e.target.value)} placeholder="Sök fullständigt namn" className="min-h-11" /></Label>}
    </div>
    {q.isLoading && <p className="text-sm">Hämtar uppgifter…</p>}
    {q.error && <p role="alert" className="text-sm text-destructive">{q.error.message}</p>}
    {!q.isLoading && !q.error && !rows.length && <p className="text-sm text-muted-foreground">{adjustmentsOnly ? "Inga efterjusteringar i urvalet." : "Inga manuella ändringar i urvalet."}</p>}
    <ul className="divide-y divide-border">{rows.map((a) => {
      const r = q.data?.retro.get(a.id);
      return <li key={a.id} className="space-y-1 break-words py-3 text-sm">
        <p className="font-medium">{q.data?.names.get(a.employee_id) ?? "Namn saknas"} · {svenskDatum(a.work_day + "T12:00:00Z")}</p>
        <p><s className="text-muted-foreground">{entriesLabel(a.before_entries)}</s> → <strong>{entriesLabel(a.after_entries)}</strong></p>
        <p>{a.reason || "Ingen anteckning"}</p>
        <p className="text-muted-foreground">{q.data?.names.get(a.created_by) ?? "Registrerare saknas"} · {new Date(a.created_at).toLocaleString("sv-SE", { timeZone: "Europe/Stockholm" })}</p>
        {r && <><p className="font-mono tabular-nums">Efterjustering från {q.data?.periods.get(r.original_period_id) ?? "period saknas"}: {signedNumber(Number(r.hours_diff))} h · {signedNumber(Number(r.amount_diff))} kr · {RETRO_STATUS_LABEL[r.status] ?? r.status}{r.status === "included" ? ` i ${q.data?.periods.get(r.included_period_id ?? "") ?? "nästa löneunderlag"}` : ""}</p>{r.decided_by && <p className={r.status === "rejected" ? "text-destructive" : ""}>Beslut: {q.data?.names.get(r.decided_by) ?? "okänd"} · {new Date(r.decided_at ?? "").toLocaleString("sv-SE", { timeZone: "Europe/Stockholm" })}{r.decision_comment ? ` · ${r.decision_comment}` : ""}</p>}{adjustmentsOnly && <p>{r.note}</p>}</>}
      </li>;
    })}</ul>
  </section>;
}