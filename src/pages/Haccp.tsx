import { useEffect, useState } from "react";
import { ClipboardCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useSite } from "@/contexts/SiteContext";
import { useStaffAuth } from "@/contexts/StaffAuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useHaccpAction, useHaccpDay, useHaccpHistory } from "@/hooks/useHaccpDay";
import { haccpRemaining, haccpTime, haccpToday } from "@/lib/haccp";
import HaccpSectionCard from "@/components/foodsafety/HaccpSectionCard";
import HaccpSettings from "@/components/foodsafety/HaccpSettings";
import HaccpDocuments from "@/components/foodsafety/HaccpDocuments";
import HaccpExportButton from "@/components/foodsafety/HaccpExportButton";
import HaccpWeekReview from "@/components/foodsafety/HaccpWeekReview";
import HaccpThermometers from "@/components/foodsafety/HaccpThermometers";
import HaccpLateEntry from "@/components/foodsafety/HaccpLateEntry";
import HaccpLateRecords from "@/components/foodsafety/HaccpLateRecords";
import HaccpRoleSettings from "@/components/foodsafety/HaccpRoleSettings";

export default function Haccp() {
  const { activeStoreId, activeStoreName } = useSite();
  const { staff } = useStaffAuth();
  const canManageSettings = staff?.is_platform_admin || staff?.primary_role === "admin";
  const today = haccpToday();
  const [date, setDate] = useState(today);
  const [tab, setTab] = useState("journal");
  const [reopen, setReopen] = useState(false);
  const [reason, setReason] = useState("");
  const [editingHistory, setEditingHistory] = useState(false);
  const query = useHaccpDay(activeStoreId, date);
  const action = useHaccpAction();
  const day = query.data;
  const history = useHaccpHistory(activeStoreId, !!day?.can_see_history && tab === "history");
  useEffect(() => { setDate(today); setTab("journal"); setEditingHistory(false); }, [activeStoreId, today]);
  const run = (name: string, args: Record<string, unknown>, onSuccess?: () => void) => action.mutate({ name, args: { _store_id: activeStoreId, _day: date, ...args } }, { onSuccess: () => { onSuccess?.(); }, onError: (e: any) => toast.error(e.message || "Kunde inte spara journalen") });
  if (!activeStoreId) return <div className="p-4"><h1 className="font-heading text-2xl">HACCP dagsjournal</h1><p className="mt-4">Välj en butik för att öppna dagens journal.</p></div>;
  if (query.isLoading) return <p className="flex items-center gap-2 p-4"><Loader2 className="h-5 w-5 animate-spin" />Hämtar dagens journal…</p>;
  if (!day) return <div className="space-y-4"><h1 className="font-heading text-2xl">HACCP dagsjournal</h1><p role="alert">{(query.error as any)?.message || "Journalen kunde inte hämtas"}</p><Button variant="outline" onClick={() => query.refetch()}>Försök igen</Button></div>;
  const remaining = haccpRemaining(day);
  const readonly = day.status === "signerad" || (date !== today && !editingHistory);
  return <main className="mx-auto max-w-3xl min-w-0 space-y-4 pb-8">
    <header className="space-y-2"><h1 className="font-heading text-2xl flex items-center gap-2"><ClipboardCheck className="h-6 w-6 shrink-0 text-primary" />HACCP dagsjournal</h1><p>{activeStoreName} · <span className="font-mono">{date}</span></p><HaccpExportButton storeId={activeStoreId} storeName={activeStoreName || "Butik"} today={today} exportedBy={staff ? `${staff.first_name} ${staff.last_name}`.trim() : "Okänd användare"} /></header>
    {day.can_see_history && <div className="space-y-3"><Tabs value={tab} onValueChange={setTab}><TabsList><TabsTrigger className="min-h-11" value="journal">Dagsjournal</TabsTrigger><TabsTrigger className="min-h-11" value="history">Historik</TabsTrigger></TabsList></Tabs><Label className="block space-y-1">Datum<Input aria-label="Journalens datum" className="min-h-11" type="date" value={date} max={today} onChange={e => { if (e.target.value) { setDate(e.target.value); setEditingHistory(false); } }} /></Label></div>}
    {tab === "history" && day.can_see_history ? <section className="divide-y divide-border border-y border-border">{history.isLoading && <p>Hämtar historik…</p>}{history.isError && <p role="alert">Kunde inte hämta historiken</p>}{history.data?.map(row => <Button variant="ghost" className="h-auto min-h-11 w-full justify-between gap-3 py-3 whitespace-normal text-left" key={row.day} onClick={() => { setDate(row.day); setEditingHistory(false); setTab("journal"); }}><span><span className="font-mono">{row.day}</span><br />{row.status === "signerad" ? "Signerad" : row.status === "oppen" ? "Öppen" : "Ej påbörjad"}{row.signed_by_name && ` av ${row.signed_by_name}`}<br />{haccpTime(row.signed_at)}</span><span className="font-mono shrink-0">{row.deviation_count} saknas/avviker</span></Button>)}</section> : <>
      {day.sections.map(s => <HaccpSectionCard key={`${activeStoreId}-${date}-${s.nyckel}-${s.reviewed}`} section={s} storeId={activeStoreId} readonly={readonly} busy={action.isPending} refresh={() => query.refetch()} review={comment => run("haccp_day_review_section", { _section: s.nyckel, _comment: comment })} />)}
      <HaccpLateRecords key={`late-${activeStoreId}-${date}`} storeId={activeStoreId} day={date} signedAt={day.status === "signerad" ? day.signed_at : null} />
      <div className="sticky bottom-0 z-10 border-t border-border bg-background p-4 pr-16 space-y-2">
        {day.status === "signerad" ? <><p className="font-medium text-success">Signerad av {day.signed_by_name}</p><p className="font-mono text-sm">{haccpTime(day.signed_at)}</p>{day.can_see_history && <Button variant="outline" className="min-h-11" onClick={() => setReopen(true)}>Öppna igen</Button>}</> : <>
          <p className="text-sm">{remaining.length ? `Återstår: ${remaining.map(s => s.rubrik).join(", ")}` : "Alla avsnitt är genomgångna."}</p>
          <Button className="min-h-11 w-full" disabled={readonly || remaining.length > 0 || action.isPending} onClick={() => run("haccp_day_sign", {}, () => toast.success("Dagen är signerad"))}>Signera dagen</Button>
        </>}
      </div>
    </>}
    <HaccpWeekReview key={`week-${activeStoreId}`} storeId={activeStoreId} today={today} />
    <HaccpLateEntry key={`late-entry-${activeStoreId}`} storeId={activeStoreId} today={today} />
    <HaccpThermometers key={`thermo-${activeStoreId}`} storeId={activeStoreId} today={today} staffName={staff ? `${staff.first_name} ${staff.last_name}`.trim() : ""} />
    <HaccpDocuments storeId={activeStoreId} />
    {canManageSettings && date === today && <HaccpSettings key={`${activeStoreId}-${JSON.stringify(day.settings)}`} day={day} />}
    {canManageSettings && <HaccpRoleSettings key={`roles-${activeStoreId}`} storeId={activeStoreId} />}
    <Dialog open={reopen} onOpenChange={setReopen}><DialogContent><DialogHeader><DialogTitle>Öppna journalen igen</DialogTitle></DialogHeader><Label className="space-y-2">Anledning, minst 10 tecken<Textarea aria-label="Anledning" value={reason} onChange={e => setReason(e.target.value)} /></Label><DialogFooter><Button className="min-h-11" disabled={reason.trim().length < 10 || action.isPending} onClick={() => run("haccp_day_reopen", { _reason: reason }, () => { setReopen(false); setReason(""); setEditingHistory(true); toast.success("Dagen är återöppnad"); })}>Öppna igen</Button></DialogFooter></DialogContent></Dialog>
  </main>;
}