import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { TYPE_LABEL } from "@/lib/timeEntries";
import { signedNumber } from "@/lib/manualStampRetro";
import { APPROVAL_LABEL, RETRO_STATUS_LABEL, weekdayDate } from "@/lib/retroAttest";
import { useIsRetroApprover } from "@/hooks/useIsRetroApprover";

type Entry = { type: keyof typeof TYPE_LABEL; at: string };
const times = (entries: unknown) =>
  ((entries as Entry[]) ?? []).map((e) => `${TYPE_LABEL[e.type] ?? e.type} ${new Date(e.at).toLocaleTimeString("sv-SE", { timeZone: "Europe/Stockholm", hour: "2-digit", minute: "2-digit" })}`).join(" · ") || "Ingen stämpling";
const when = (t: string | null) => (t ? new Date(t).toLocaleString("sv-SE", { timeZone: "Europe/Stockholm", dateStyle: "short", timeStyle: "short" }) : "");

/** Efterjusteringar för utbetalda perioder (för räknare i Granska lön). RLS visar bara godkännarna raderna. */
export function useRetroAttest(legalEntityId?: string) {
  return useQuery({
    queryKey: ["retro_attest", legalEntityId ?? "all"],
    queryFn: async () => {
      const rows = [];
      for (let offset = 0; ; offset += 500) {
        let q = supabase.from("payroll_retro_adjustments").select("id,status").order("id").range(offset, offset + 499);
        if (legalEntityId) q = q.eq("legal_entity_id", legalEntityId);
        const { data, error } = await q;
        if (error) throw error;
        rows.push(...(data ?? []));
        if ((data ?? []).length < 500) break;
      }
      return { rows };
    },
  });
}

/** Alla Caisas efterregistreringar/ändringar som ska godkännas. Godkännande registreras bara; inget räknas om. */
function useApprovals(legalEntityId?: string) {
  return useQuery({
    queryKey: ["manual_stamp_approvals", legalEntityId ?? "all"],
    queryFn: async () => {
      const audits = [];
      for (let offset = 0; ; offset += 500) {
        let q = supabase.from("manual_stamp_audit").select("id,employee_id,work_day,before_entries,after_entries,reason,created_by,created_at,approval_status,decided_by,decided_at,decision_comment,legal_entity_id")
          .not("approval_status", "is", null).order("created_at", { ascending: false }).order("id").range(offset, offset + 499);
        if (legalEntityId) q = q.eq("legal_entity_id", legalEntityId);
        const { data, error } = await q;
        if (error) throw error;
        audits.push(...(data ?? []));
        if ((data ?? []).length < 500) break;
      }
      const ids = audits.map((a) => a.id);
      const { data: retro } = ids.length ? await supabase.from("payroll_retro_adjustments").select("audit_id,amount_diff,hours_diff,status,original_period_id,included_period_id").in("audit_id", ids) : { data: [] };
      const periodIds = [...new Set((retro ?? []).flatMap((r) => [r.original_period_id, r.included_period_id].filter(Boolean) as string[]))];
      const empIds = [...new Set(audits.map((a) => a.employee_id))];
      const actorIds = [...new Set(audits.flatMap((a) => [a.created_by, a.decided_by].filter(Boolean) as string[]))];
      const [periods, employees, actors] = await Promise.all([
        periodIds.length ? supabase.from("payroll_periods").select("id,period").in("id", periodIds) : Promise.resolve({ data: [] as { id: string; period: string }[] }),
        empIds.length ? supabase.from("employees").select("id,first_name,last_name").in("id", empIds) : Promise.resolve({ data: [] as { id: string; first_name: string; last_name: string }[] }),
        actorIds.length ? supabase.from("staff").select("user_id,first_name,last_name").in("user_id", actorIds) : Promise.resolve({ data: [] as { user_id: string | null; first_name: string; last_name: string }[] }),
      ]);
      return {
        audits,
        retro: new Map((retro ?? []).map((r) => [r.audit_id, r])),
        periods: new Map((periods.data ?? []).map((p) => [p.id, p.period])),
        names: new Map([...(employees.data ?? []).map((e) => [e.id, `${e.first_name} ${e.last_name}`] as const), ...(actors.data ?? []).filter((s) => s.user_id).map((s) => [s.user_id as string, `${s.first_name} ${s.last_name}`] as const)]),
      };
    },
  });
}

export function RetroAttestList({ legalEntityId, title = "Efterjusteringar att godkänna" }: { legalEntityId?: string; title?: string }) {
  const can = useIsRetroApprover();
  const q = useApprovals(can ? legalEntityId : "__none__");
  const qc = useQueryClient();
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const decide = useMutation({
    mutationFn: async (v: { id: string; decision: "approved" | "rejected"; comment?: string }) => {
      const { error } = await supabase.rpc("decide_manual_stamp", { _audit_id: v.id, _decision: v.decision, _comment: v.comment ?? null });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(v.decision === "approved" ? "Godkänd" : "Avslagen");
      setRejecting(null); setComment("");
      for (const key of ["manual_stamp_approvals", "retro_attest", "manual_stamp_audit", "payroll_lines", "notification-counts"]) void qc.invalidateQueries({ queryKey: [key] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  if (!can || q.isLoading) return null;
  const audits = q.data?.audits ?? [];
  const pending = audits.filter((a) => a.approval_status === "pending");
  const decided = audits.filter((a) => a.approval_status !== "pending").slice(0, 20);
  const item = (a: (typeof audits)[number]) => {
    const r = q.data?.retro.get(a.id);
    return <li key={a.id} className={`space-y-2 break-words py-3 text-sm ${a.approval_status === "rejected" ? "opacity-70" : ""}`}>
      <p className="font-medium">{q.data?.names.get(a.employee_id) ?? "Namn saknas"} · {weekdayDate(a.work_day)}</p>
      <p><s className="text-muted-foreground">{times(a.before_entries)}</s> → <strong>{times(a.after_entries)}</strong></p>
      {r && <p className="font-mono tabular-nums">Lön {q.data?.periods.get(r.original_period_id) ?? ""} redan utbetald: <strong>{signedNumber(Number(r.amount_diff))} kr</strong> · {RETRO_STATUS_LABEL[r.status] ?? r.status}{r.status === "included" && ` i ${q.data?.periods.get(r.included_period_id ?? "") ?? "nästa lön"}`}</p>}
      <p>Orsak: {a.reason || "saknas"}</p>
      <p className="text-muted-foreground">Registrerad av {q.data?.names.get(a.created_by ?? "") ?? "okänd"} · {when(a.created_at)}</p>
      {a.approval_status !== "pending" && <p className={a.approval_status === "rejected" ? "font-semibold text-destructive" : "font-medium"}>
        {APPROVAL_LABEL[a.approval_status ?? ""] ?? a.approval_status} av {q.data?.names.get(a.decided_by ?? "") ?? "okänd"} · {when(a.decided_at)}{a.decision_comment && ` · ”${a.decision_comment}”`}
      </p>}
      {a.approval_status === "pending" && (rejecting === a.id
        ? <div className="space-y-2">
            <Textarea aria-label="Kommentar till avslag" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Varför avslås ändringen?" />
            <div className="flex flex-wrap gap-2">
              <Button variant="destructive" className="min-h-11" disabled={comment.trim().length < 3 || decide.isPending} onClick={() => decide.mutate({ id: a.id, decision: "rejected", comment })}>{comment.trim().length < 3 ? "Skriv en kommentar" : "Avslå"}</Button>
              <Button variant="ghost" className="min-h-11" onClick={() => { setRejecting(null); setComment(""); }}>Avbryt</Button>
            </div>
          </div>
        : <div className="flex flex-wrap gap-2">
            <Button className="min-h-11" disabled={decide.isPending} onClick={() => decide.mutate({ id: a.id, decision: "approved" })}>Godkänn</Button>
            <Button variant="outline" className="min-h-11" disabled={decide.isPending} onClick={() => { setRejecting(a.id); setComment(""); }}>Avslå</Button>
          </div>)}
    </li>;
  };
  return <section aria-label={title} className="space-y-2 rounded-md border border-border p-3">
    <h2 className="text-base font-semibold">{title} <span className="font-mono tabular-nums">({pending.length})</span></h2>
    {q.error && <p role="alert" className="text-sm text-destructive">{(q.error as Error).message}</p>}
    {pending.length === 0 && <p className="text-sm text-muted-foreground">Inget väntar på godkännande.</p>}
    <ul className="divide-y divide-border">{pending.map(item)}</ul>
    {decided.length > 0 && <details><summary className="cursor-pointer py-2 text-sm">Beslutade ({decided.length})</summary><ul className="divide-y divide-border">{decided.map(item)}</ul></details>}
  </section>;
}
