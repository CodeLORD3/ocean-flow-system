/**
 * Sjukdagar i attestflödet: en post per sjukdag med klockslag, timmar,
 * dag i sjukperioden och karens. Bara godkända dagar går till löneunderlaget.
 * Listan visas bara för admin/HR och godkännarna (prövas i databasen).
 */
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { IndustryButton, IndustryRow, SectionLabel, StatusLabel } from "@/components/industry";
import { useDecideSickDay, useSetSickMedicalCert, useSickAttestData } from "@/hooks/useSickAttest";
import { sickAttestPosts, sickDateText, sickHoursText, type SickAttestPost } from "@/lib/sickAttest";
import { sickAddDays } from "@/lib/sickPay";
import { workplaceToday } from "@/lib/shiftColleagues";

const STATUS: Record<string, { label: string; tone: "ok" | "progress" | "alert" | "neutral" }> = {
  pending: { label: "Väntar på attest", tone: "progress" },
  approved: { label: "Godkänd", tone: "ok" },
  rejected: { label: "Nekad", tone: "alert" },
  tidigare: { label: "Före attestkravet", tone: "neutral" },
};

export function SickDayAttestList() {
  const from = useMemo(() => sickAddDays(workplaceToday(), -62), []);
  const { data, error } = useSickAttestData(from);
  const decide = useDecideSickDay();
  const cert = useSetSickMedicalCert();
  const [showDecided, setShowDecided] = useState(false);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  const posts = useMemo(() => (data ? sickAttestPosts(data, from) : []), [data, from]);
  const pending = posts.filter((p) => p.status === "pending");
  const decided = posts.filter((p) => p.status === "approved" || p.status === "rejected").reverse();
  if (error || !data || (pending.length === 0 && decided.length === 0)) return null;
  const busy = decide.isPending || cert.isPending;

  const run = async (post: SickAttestPost, approve: boolean, note?: string) => {
    try {
      await decide.mutateAsync({ employeeId: post.employeeId, day: post.day, approve, note });
      toast.success(`${post.name}, ${sickDateText(post.day)}: ${approve ? "sjukdagen godkänd" : "sjukdagen nekad"}`);
      setRejecting(null);
      setReason("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Beslutet kunde inte sparas");
    }
  };
  const approveAll = async () => {
    const mine = pending.filter((p) => !p.isSelf);
    try {
      for (const post of mine) await decide.mutateAsync({ employeeId: post.employeeId, day: post.day, approve: true });
      toast.success(`${mine.length} sjukdagar godkända`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Beslutet kunde inte sparas");
    }
  };
  const setCert = async (post: SickAttestPost, received: boolean) => {
    try {
      await cert.mutateAsync({ periodId: post.periodId, received });
      toast.success(received ? "Läkarintyg markerat som inlämnat" : "Markeringen för läkarintyg är borttagen");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte spara");
    }
  };

  const row = (post: SickAttestPost) => {
    const status = STATUS[post.status];
    return (
      <li key={post.key}>
        <IndustryRow edge={post.status === "rejected" ? "alert" : post.status === "pending" ? "accent-2" : "accent"}>
          <div className="w-full min-w-0 space-y-2">
            <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="break-words text-sm font-medium">{post.name}</p>
                <p className="ind-mono break-words text-xs">{sickDateText(post.day)} · {post.timeText} · {sickHoursText(post.hours)}</p>
                <p className="ind-muted break-words text-xs">
                  Dag {post.dayNo} i sjukperioden{post.karensText ? ` · ${post.karensText}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-1">
                {post.karensDay && <StatusLabel tone="progress">Karens</StatusLabel>}
                {post.phase === "fk" && <StatusLabel tone="alert">Försäkringskassan</StatusLabel>}
                <StatusLabel tone={status.tone}>{status.label}</StatusLabel>
              </div>
            </div>
            {post.phase === "fk" && (
              <p className="break-words text-xs">
                Dag 15 eller senare: ingen sjuklön från arbetsgivaren.
                {post.fkDeadline ? ` Anmäl till Försäkringskassan senast ${sickDateText(post.fkDeadline)}.` : ""}
              </p>
            )}
            {post.certRequired && (
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs">{post.certReceived ? "Läkarintyg inlämnat." : "Läkarintyg krävs från dag 8."}</p>
                <IndustryButton variant="ghost" disabled={busy} onClick={() => setCert(post, !post.certReceived)}>
                  {post.certReceived ? "Ångra markeringen" : "Markera läkarintyg inlämnat"}
                </IndustryButton>
              </div>
            )}
            {post.status !== "pending" && post.decidedBy && (
              <p className="ind-muted break-words text-xs">
                {post.decidedBy}, {post.decidedAt ? new Date(post.decidedAt).toLocaleString("sv-SE", { timeZone: "Europe/Stockholm", dateStyle: "short", timeStyle: "short" }) : ""}
                {post.note ? ` · ${post.note}` : ""}
              </p>
            )}
            {data.can_decide && post.isSelf && <p className="ind-muted text-xs">Din egen sjukdag attesteras av en annan godkännare.</p>}
            {data.can_decide && !post.isSelf && rejecting !== post.key && (
              <div className="flex flex-wrap gap-2">
                {post.status !== "approved" && <IndustryButton variant="primary" size="touch" disabled={busy} onClick={() => run(post, true)}>Godkänn</IndustryButton>}
                {post.status !== "rejected" && <IndustryButton variant="secondary" size="touch" disabled={busy} onClick={() => { setRejecting(post.key); setReason(""); }}>Neka</IndustryButton>}
              </div>
            )}
            {rejecting === post.key && (
              <div className="space-y-2">
                <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Orsak (krävs)" aria-label="Orsak till att sjukdagen nekas" />
                <div className="flex flex-wrap gap-2">
                  <IndustryButton variant="ghost" onClick={() => setRejecting(null)}>Avbryt</IndustryButton>
                  <IndustryButton variant="primary" disabled={busy || !reason.trim()} onClick={() => run(post, false, reason.trim())}>Neka sjukdagen</IndustryButton>
                </div>
              </div>
            )}
          </div>
        </IndustryRow>
      </li>
    );
  };

  return (
    <section className="min-w-0 space-y-3" aria-label="Sjukdagar att godkänna">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-0">
          <SectionLabel>Sjukdagar att godkänna · {pending.length}</SectionLabel>
          <p className="ind-muted text-xs">Bara godkända sjukdagar går till löneunderlaget. {data.can_decide ? "" : "Beslut tas av Caisa Carning, Fredric Lindqvist eller Baldvin Ahlander."}</p>
        </div>
        {data.can_decide && pending.filter((p) => !p.isSelf).length > 1 && (
          <IndustryButton variant="secondary" size="touch" disabled={busy} onClick={approveAll}>Godkänn alla</IndustryButton>
        )}
      </div>
      {pending.length === 0 ? <p className="ind-muted text-sm">Inga sjukdagar väntar på attest.</p> : <ul className="space-y-2">{pending.map(row)}</ul>}
      {decided.length > 0 && (
        <IndustryButton variant="ghost" onClick={() => setShowDecided((v) => !v)}>
          {showDecided ? "Dölj beslutade" : `Visa beslutade (${decided.length})`}
        </IndustryButton>
      )}
      {showDecided && <ul className="space-y-2">{decided.map(row)}</ul>}
    </section>
  );
}
