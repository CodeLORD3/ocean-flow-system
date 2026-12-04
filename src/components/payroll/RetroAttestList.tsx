import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { svenskDatum } from "@/lib/swedishTime";
import { TYPE_LABEL } from "@/lib/timeEntries";
import { signedNumber } from "@/lib/manualStampRetro";
import { RETRO_STATUS_LABEL } from "@/lib/retroAttest";
import { useIsRetroApprover } from "@/hooks/useIsRetroApprover";

type Entry = { type: keyof typeof TYPE_LABEL; at: string };
const times = (entries: unknown) =>
  ((entries as Entry[]) ?? []).map((e) => `${TYPE_LABEL[e.type] ?? e.type} ${new Date(e.at).toLocaleTimeString("sv-SE", { timeZone: "Europe/Stockholm", hour: "2-digit", minute: "2-digit" })}`).join(" · ") || "Ingen stämpling";

/** Efterjusteringar för utbetalda perioder som väntar på (eller fått) attest. RLS visar bara rader användaren får attestera. */
export function useRetroAttest(legalEntityId?: string) {
  return useQuery({
    queryKey: ["retro_attest", legalEntityId ?? "all"],
    queryFn: async () => {
      const rows = [];
      for (let offset = 0; ; offset += 500) {
        let q = supabase.from("payroll_retro_adjustments").select("*").order("created_at", { ascending: false }).order("id").range(offset, offset + 499);
        if (legalEntityId) q = q.eq("legal_entity_id", legalEntityId);
        const { data, error } = await q;
        if (error) throw error;
        rows.push(...(data ?? []));
        if ((data ?? []).length < 500) break;
      }
      const auditIds = rows.map((r) => r.audit_id);
      const periodIds = [...new Set(rows.flatMap((r) => [r.original_period_id, r.included_period_id].filter(Boolean) as string[]))];
      const [audits, periods, employees] = await Promise.all([
        auditIds.length ? supabase.from("manual_stamp_audit").select("id,before_entries,after_entries").in("id", auditIds) : Promise.resolve({ data: [] as { id: string; before_entries: unknown; after_entries: unknown }[] }),
        periodIds.length ? supabase.from("payroll_periods").select("id,period").in("id", periodIds) : Promise.resolve({ data: [] as { id: string; period: string }[] }),
        rows.length ? supabase.from("employees").select("id,first_name,last_name").in("id", [...new Set(rows.map((r) => r.employee_id))]) : Promise.resolve({ data: [] as { id: string; first_name: string; last_name: string }[] }),
      ]);
      const actorIds = [...new Set(rows.flatMap((r) => [r.created_by, r.decided_by].filter(Boolean) as string[]))];
      const { data: actors } = actorIds.length ? await supabase.from("staff").select("user_id,first_name,last_name").in("user_id", actorIds) : { data: [] };
      return {
        rows,
        audits: new Map((audits.data ?? []).map((a) => [a.id, a])),
        periods: new Map((periods.data ?? []).map((p) => [p.id, p.period])),
        names: new Map([...(employees.data ?? []).map((e) => [e.id, `${e.first_name} ${e.last_name}`] as const), ...(actors ?? []).filter((s) => s.user_id).map((s) => [s.user_id as string, `${s.first_name} ${s.last_name}`] as const)]),
      };
    },
  });
}

export function RetroAttestList({ legalEntityId, title = "Efterjusteringar att attestera" }: { legalEntityId?: string; title?: string }) {
  const q = useRetroAttest(legalEntityId);
  const canDecide = useIsRetroApprover();
  const qc = useQueryClient();
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const decide = useMutation({
    mutationFn: async (v: { id: string; decision: "attested" | "rejected"; comment?: string }) => {
      const { error } = await supabase.rpc("decide_payroll_retro", { _id: v.id, _decision: v.decision, _comment: v.comment ?? null });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(v.decision === "attested" ? "Godkänd – läggs på nästa lön" : "Avslagen – tas inte med i lönen");
      setRejecting(null); setComment("");
      void qc.invalidateQueries({ queryKey: ["retro_attest"] });
      void qc.invalidateQueries({ queryKey: ["manual_stamp_audit"] });
      void qc.invalidateQueries({ queryKey: ["payroll_lines"] });
      void qc.invalidateQueries({ queryKey: ["notification-counts"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const rows = q.data?.rows ?? [];
  if (q.isLoading || (!q.error && !rows.length)) return null;
  const pending = rows.filter((r) => r.status === "pending_attest");
  const decided = rows.filter((r) => r.status !== "pending_attest").slice(0, 20);
  const item = (r: (typeof rows)[number]) => {
    const a = q.data?.audits.get(r.audit_id);
    const ob = r.ob_diff as Record<string, number>;
    const obText = ["50", "70", "100"].filter((k) => Number(ob?.[k] ?? 0) !== 0).map((k) => `OB ${k} % ${signedNumber(Number(ob[k]))} h`).join(" · ");
    const status = RETRO_STATUS_LABEL[r.status] ?? r.status;
    return <li key={r.id} className={`space-y-2 break-words py-3 text-sm ${r.status === "rejected" ? "opacity-70" : ""}`}>
      <p className="font-medium">{q.data?.names.get(r.employee_id) ?? "Namn saknas"} · {svenskDatum(r.work_day + "T12:00:00Z")} · Efterjustering från {q.data?.periods.get(r.original_period_id) ?? "period saknas"}</p>
      {a && <p><s className="text-muted-foreground">{times(a.before_entries)}</s> → <strong>{times(a.after_entries)}</strong></p>}
      <p className="font-mono tabular-nums">{signedNumber(Number(r.hours_diff))} h{obText ? ` · ${obText}` : ""} · <strong>{signedNumber(Number(r.amount_diff))} kr</strong></p>
      <p>Orsak: {r.reason || "saknas"} · Registrerad av {q.data?.names.get(r.created_by ?? "") ?? "okänd"}</p>
      <p className={r.status === "rejected" ? "font-semibold text-destructive" : "font-medium"}>
        {status}{r.status === "included" && ` i ${q.data?.periods.get(r.included_period_id ?? "") ?? "nästa lön"}`}
        {r.decided_by && ` · ${q.data?.names.get(r.decided_by) ?? "okänd"} ${new Date(r.decided_at ?? "").toLocaleString("sv-SE", { timeZone: "Europe/Stockholm" })}`}
        {r.decision_comment && ` · ”${r.decision_comment}”`}
      </p>
      {r.status === "pending_attest" && canDecide && (rejecting === r.id
        ? <div className="space-y-2">
            <Textarea aria-label="Kommentar till avslag" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Varför avslås efterjusteringen?" />
            <div className="flex flex-wrap gap-2">
              <Button variant="destructive" className="min-h-11" disabled={comment.trim().length < 3 || decide.isPending} onClick={() => decide.mutate({ id: r.id, decision: "rejected", comment })}>{comment.trim().length < 3 ? "Skriv en kommentar" : "Avslå"}</Button>
              <Button variant="ghost" className="min-h-11" onClick={() => { setRejecting(null); setComment(""); }}>Avbryt</Button>
            </div>
          </div>
        : <div className="flex flex-wrap gap-2">
            <Button className="min-h-11" disabled={decide.isPending} onClick={() => decide.mutate({ id: r.id, decision: "attested" })}>Godkänn</Button>
            <Button variant="outline" className="min-h-11" disabled={decide.isPending} onClick={() => { setRejecting(r.id); setComment(""); }}>Avslå</Button>
          </div>)}
    </li>;
  };
  return <section aria-label={title} className="space-y-2 rounded-md border border-border p-3">
    <h2 className="text-base font-semibold">{title} {pending.length > 0 && <span className="font-mono tabular-nums">({pending.length} väntar)</span>}</h2>
    {q.error && <p role="alert" className="text-sm text-destructive">{(q.error as Error).message}</p>}
    {pending.length === 0 && <p className="text-sm text-muted-foreground">Inga efterjusteringar väntar på attest.</p>}
    <ul className="divide-y divide-border">{pending.map(item)}</ul>
    {decided.length > 0 && <details><summary className="cursor-pointer py-2 text-sm">Beslutade ({decided.length})</summary><ul className="divide-y divide-border">{decided.map(item)}</ul></details>}
  </section>;
}
