import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { haccpRpc } from "@/hooks/useHaccpDay";
import { haccpTime } from "@/lib/haccp";
import { weekStart } from "@/lib/haccpWeek";
import { HaccpLateWeekList } from "./HaccpLateRecords";

type WeekDay = { day: string; status: string; signed_by_name: string | null; signed_at: string | null; sections: { nyckel: string; rubrik: string; auto_status: string; reviewed: boolean }[] };
type Week = { week_start: string; week_end: string; days: WeekDay[]; deviations: { id: string; rubrik: string; beskrivning: string | null; atgard: string | null; skapad: string; stangd: string | null }[]; can_sign: boolean; ansvarig: string | null; ersattare: string | null; review: { signed_by_name: string; signed_at: string; comment: string } | null };
const statusText: Record<string, string> = { ok: "OK", saknas: "Saknas", avvikelse: "Avvikelse", inget_idag: "Inget" };
const dayStatus: Record<string, string> = { signerad: "Signerad", oppen: "Öppen", ej_paborjad: "Ej påbörjad" };
const weekday = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("sv-SE", { weekday: "long", timeZone: "UTC" });

export default function HaccpWeekReview({ storeId, today }: { storeId: string; today: string }) {
  const [day, setDay] = useState(today);
  const [comment, setComment] = useState("");
  const ws = weekStart(day);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["haccp_week", storeId, ws], retry: false, queryFn: () => haccpRpc<Week>("haccp_week_get", { _store_id: storeId, _week_start: ws }) });
  const sign = useMutation({ mutationFn: () => haccpRpc<Week>("haccp_week_sign", { _store_id: storeId, _week_start: ws, _comment: comment }),
    onSuccess: () => { setComment(""); toast.success("Veckan är signerad"); qc.invalidateQueries({ queryKey: ["haccp_week"] }); }, onError: (e: any) => toast.error(e.message || "Kunde inte signera veckan") });
  const w = q.data;
  return <section aria-label="Veckogenomgång" className="space-y-4 border-t border-border pt-6 min-w-0">
    <h2 className="font-heading text-lg">Veckogenomgång</h2>
    <Label className="block space-y-1">Dag i veckan<Input aria-label="Veckans datum" className="min-h-11" type="date" max={today} value={day} onChange={e => e.target.value && setDay(e.target.value)} /></Label>
    {q.isLoading && <p>Hämtar veckan…</p>}
    {q.isError && <p role="alert" className="text-sm">{(q.error as any)?.message || "Veckan kunde inte hämtas"}</p>}
    {w && <>
      <p className="text-sm">Vecka <span className="font-mono">{w.week_start}</span> till <span className="font-mono">{w.week_end}</span>. HACCP-ansvarig: {w.ansvarig || "inte vald"}. Ersättare: {w.ersattare || "inte vald"}.</p>
      <div className="divide-y divide-border border-y border-border">{w.days.map(d => <div key={d.day} className="py-3 space-y-2">
        <p className="font-medium text-sm"><span className="capitalize">{weekday(d.day)}</span> <span className="font-mono">{d.day}</span> · {dayStatus[d.status] ?? d.status}{d.signed_by_name && ` av ${d.signed_by_name}, ${haccpTime(d.signed_at)}`}</p>
        <div className="flex flex-wrap gap-1.5">{d.sections.map(s => <Badge key={s.nyckel} variant={s.auto_status === "avvikelse" ? "destructive" : "outline"} className="whitespace-normal">{s.rubrik}: {statusText[s.auto_status] ?? s.auto_status}</Badge>)}</div>
      </div>)}</div>
      <div className="space-y-2"><h3 className="font-medium">Veckans avvikelser (<span className="font-mono">{w.deviations.length}</span>)</h3>
        {w.deviations.length === 0 ? <p className="text-sm text-muted-foreground">Inga avvikelser denna vecka.</p> : <ul className="divide-y divide-border">{w.deviations.map(dv => <li key={dv.id} className="py-2 text-sm break-words"><p className="font-medium">{dv.rubrik}</p>{dv.beskrivning && <p>{dv.beskrivning}</p>}<p className="text-muted-foreground"><span className="font-mono">{haccpTime(dv.skapad)}</span> · {dv.stangd ? "Stängd" : "Öppen"} · Åtgärd: {dv.atgard || "Saknas"}</p></li>)}</ul>}
      </div>
      <HaccpLateWeekList storeId={storeId} from={w.week_start} to={w.week_end} signed={Object.fromEntries(w.days.map(d => [d.day, d.status === "signerad" ? d.signed_at : null]))} />
      {w.review ? <div className="rounded-md border border-border border-l-4 border-l-success bg-card p-4 text-sm space-y-1"><p className="font-medium text-success">Veckan signerad av {w.review.signed_by_name}</p><p className="font-mono">{haccpTime(w.review.signed_at)}</p><p>{w.review.comment}</p></div>
        : w.can_sign ? <div className="space-y-2"><Label className="block space-y-1">Kommentar, minst 10 tecken<Textarea aria-label="Kommentar veckogenomgång" value={comment} onChange={e => setComment(e.target.value)} /></Label><Button className="min-h-11 w-full sm:w-auto" disabled={comment.trim().length < 10 || sign.isPending} onClick={() => sign.mutate()}>Signera veckan</Button></div>
        : <p className="text-sm text-muted-foreground">Veckan signeras av HACCP-ansvarig eller ersättare.</p>}
    </>}
  </section>;
}
