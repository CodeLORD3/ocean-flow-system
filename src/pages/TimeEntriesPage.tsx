/**
 * Stämplingsvy och personalliggare (inspektörsläge).
 *
 * Journalen är append-only: manuell efterregistrering skapar source='manual'
 * och en korrigering skapar source='correction' med referens till originalet.
 */
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  IndustryFrame,
  IndustryButton,
  IndustryRow,
  SectionLabel,
  StatusLabel,
  DecisionBar,
} from "@/components/industry";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { AlertTriangle, Loader2, Plus, Pencil, Printer, ShieldCheck, X } from "lucide-react";
import {
  useTimeEntries,
  useCreateTimeEntry,
  useClockSyncFailures,
  useDismissSyncFailure,
  useRegisterSyncFailure,
  type ClockSyncFailure,
  type TimeEntry,
} from "@/hooks/useClock";
import { useEmployees } from "@/hooks/useEmployees";
import { useStores } from "@/hooks/useStores";
import {
  summarizeDays,
  effectiveEntries,
  hhmm,
  durationLabel,
  TYPE_LABEL,
  SOURCE_LABEL,
} from "@/lib/timeEntries";
import { svenskDatum, svenskTid, svenskTidpunkt } from "@/lib/swedishTime";
import { StatusPill } from "@/components/staff/ui";
import { StampEditButton, useCanEditStamps } from "@/components/staff/StampEdit";
import { ManualClockInPanel } from "@/components/staff/ManualClockIn";
import { ForgottenClockOutList } from "@/components/staff/ForgottenClockOut";
import { ManualStampAudit } from "@/components/staff/ManualStampAudit";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const today = () => svenskDatum();

export default function TimeEntriesPage() {
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [storeId, setStoreId] = useState<string>("");
  const [inspector, setInspector] = useState(false);
  const [inspectorSessionId, setInspectorSessionId] = useState<string | null>(null);
  const [inspectorExpiresAt, setInspectorExpiresAt] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [manualOpen, setManualOpen] = useState(false);
  const [correcting, setCorrecting] = useState<TimeEntry | null>(null);
  const [failure, setFailure] = useState<ClockSyncFailure | null>(null);
  const [failureForm, setFailureForm] = useState({ employee_id: "", note: "" });

  const canEdit = useCanEditStamps();
  const { data: stores = [] } = useStores();
  const { data: employees = [] } = useEmployees(true);
  const { data: entries = [], isLoading } = useTimeEntries(from, to, storeId || null);
  const { data: syncFailures = [] } = useClockSyncFailures("open");
  const createEntry = useCreateTimeEntry();
  const registerFailure = useRegisterSyncFailure();
  const dismissFailure = useDismissSyncFailure();

  const [form, setForm] = useState({
    employee_id: "",
    type: "in" as TimeEntry["type"],
    time: "08:00",
    date: today(),
    note: "",
  });

  const employeeName = useMemo(
    () => new Map(employees.map((e) => [e.id, `${e.first_name} ${e.last_name}`])),
    [employees],
  );
  const storeName = useMemo(() => new Map(stores.map((s) => [s.id, s.name])), [stores]);

  const [showVoided, setShowVoided] = useState(false);
  const summaries = useMemo(() => summarizeDays(entries), [entries]);
  const effective = useMemo(() => effectiveEntries(entries), [entries]);
  const { data: userNames = [] } = useQuery({ queryKey: ["staff_user_names"], queryFn: async () => {
    const { data } = await supabase.from("staff").select("user_id, first_name, last_name").not("user_id", "is", null);
    return ((data ?? []) as any[]).map((u) => ({ user_id: u.user_id as string, full_name: `${u.first_name ?? ""} ${u.last_name ?? ""}`.trim() }));
  } });
  const userName = useMemo(() => new Map(userNames.map((u) => [u.user_id, u.full_name ?? ""])), [userNames]);
  const effectiveIds = useMemo(() => new Set(effective.map((e) => e.id)), [effective]);
  const hiddenCount = entries.length - effective.length;
  const journal = useMemo(
    () =>
      [...entries]
        .filter((e) => showVoided || effectiveIds.has(e.id))
        .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)),
    [entries, showVoided, effectiveIds],
  );

  const submitManual = async () => {
    if (!form.employee_id) return;
    const occurredAt = svenskTidpunkt(form.date, form.time).toISOString();
    try {
      await createEntry.mutateAsync({
        employee_id: form.employee_id,
        store_id: storeId || null,
        type: form.type,
        occurred_at: occurredAt,
        note: form.note || null,
      });
      toast.success("Stämpling efterregistrerad");
      setManualOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte spara");
    }
  };

  const submitCorrection = async (kind: "replace" | "void") => {
    if (!correcting) return;
    const occurredAt =
      kind === "replace"
        ? svenskTidpunkt(form.date, form.time).toISOString()
        : correcting.occurred_at;
    try {
      await createEntry.mutateAsync({
        employee_id: correcting.employee_id,
        store_id: correcting.store_id,
        station_id: correcting.station_id,
        type: correcting.type,
        occurred_at: occurredAt,
        corrects_entry_id: correcting.id,
        correction_kind: kind,
        note: form.note || null,
      });
      toast.success(kind === "void" ? "Stämplingen ogiltigförklarad" : "Rättelse sparad");
      setCorrecting(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte spara rättelsen");
    }
  };

  const openCorrection = (entry: TimeEntry) => {
    setCorrecting(entry);
    setForm((f) => ({
      ...f,
      date: svenskDatum(entry.occurred_at),
      time: svenskTid(entry.occurred_at).slice(0, 5),
      note: "",
    }));
  };

  const submitFailureRegistration = async () => {
    if (!failure) return;
    try {
      await registerFailure.mutateAsync({
        id: failure.id,
        employee_id: failureForm.employee_id,
        occurred_at: failure.occurred_at,
        punch_type: failure.punch_type,
        store_id: failure.store_id,
        station_id: failure.station_id,
        work_site_id: failure.work_site_id,
        cost_center: failure.cost_center,
        note: failureForm.note,
      });
      toast.success("Stämplingen är registrerad i journalen");
      setFailure(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte registrera stämplingen");
    }
  };

  const submitFailureDismissal = async () => {
    if (!failure) return;
    try {
      await dismissFailure.mutateAsync({ id: failure.id, note: failureForm.note });
      toast.success("Posten avfärdad med skäl");
      setFailure(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte avfärda posten");
    }
  };



  const openInspector = async () => {
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    const token = crypto.randomUUID();
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`INSPECTOR:${token}`));
    const tokenHash = Array.from(new Uint8Array(bytes)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
    const { data, error } = await supabase
      .from("inspector_sessions")
      .insert({ token_hash: tokenHash, work_site_id: null, expires_at: expiresAt, reason: "Personalliggare visad för kontroll" })
      .select("id")
      .single();
    if (error) {
      toast.error("Kunde inte öppna inspektörsläget");
      return;
    }
    setInspectorSessionId(data.id);
    setInspectorExpiresAt(expiresAt);
    setInspector(true);
  };

  const closeInspector = async () => {
    if (inspectorSessionId) {
      await supabase.from("inspector_sessions").update({ revoked_at: new Date().toISOString() }).eq("id", inspectorSessionId);
    }
    setInspectorSessionId(null);
    setInspectorExpiresAt(null);
    setInspector(false);
  };

  const ledgerRows = summaries.filter((s) => s.first_in || s.last_out);

  const filters = (
    <div className="flex flex-wrap items-end gap-3">
      <div className="space-y-1 max-md:min-w-0 max-md:w-full">
        <Label className="text-xs">Från</Label>
        <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-[150px] max-md:w-full" />
      </div>
      <div className="space-y-1 max-md:min-w-0 max-md:w-full">
        <Label className="text-xs">Till</Label>
        <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-[150px] max-md:w-full" />
      </div>
      <div className="space-y-1 max-md:min-w-0 max-md:w-full">
        <Label className="text-xs">Enhet</Label>
        <Select value={storeId || "all"} onValueChange={(v) => setStoreId(v === "all" ? "" : v)}>
          <SelectTrigger className="w-[220px] max-md:w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Alla enheter</SelectItem>
            {stores.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );

  if (inspector) {
    const printedAt = `${svenskDatum()} ${svenskTid()}`;
    const unitLabel = storeId ? storeName.get(storeId) ?? "–" : "Alla enheter";
    return (
      <div className="fixed inset-0 z-50 ind-inspect overflow-auto p-6 print:p-0">
        <div className="flex items-center justify-between mb-6 ind-print-hidden">
           <div>
            <SectionLabel>Elektronisk personalliggare — låst läge</SectionLabel>
            <h1 className="ind-h2">
              {unitLabel} · {from} – {to}
            </h1>
            {inspectorExpiresAt && (
              <p className="ind-muted text-xs">Kontrollsession aktiv till {svenskTid(inspectorExpiresAt).slice(0, 5)}</p>
            )}
          </div>
          <div className="flex gap-2">
            <IndustryButton variant="secondary" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Skriv ut / PDF
            </IndustryButton>
            <IndustryButton variant="ghost" onClick={() => void closeInspector()}>
              <X className="h-4 w-4" /> Stäng
            </IndustryButton>
          </div>
        </div>

        <SectionLabel className="mb-2">Närvaro</SectionLabel>
        <table className="staff-mobile-table">
          <thead>
            <tr>
              <th>Datum</th>
              <th>Person</th>
              <th>Start</th>
              <th>Slut</th>
              <th>Rast</th>
              <th>Arbetad tid</th>
              <th>Källa</th>
            </tr>
          </thead>
          <tbody>
            {ledgerRows.map((r) => (
              <tr key={`${r.employee_id}-${r.day}`}>
                <td className="ind-mono" data-label="Datum">{r.day}</td>
                <td data-label="Person">{employeeName.get(r.employee_id) ?? r.employee_id}</td>
                <td className="ind-mono" data-label="Start">{hhmm(r.first_in)}</td>
                <td className="ind-mono" data-label="Slut">{hhmm(r.last_out)}</td>
                <td className="ind-mono" data-label="Rast">{durationLabel(r.break_seconds)}</td>
                <td className="ind-mono" data-label="Arbetad tid">{durationLabel(r.work_seconds)}</td>
                <td data-label="Källa">{r.sources.map((s) => SOURCE_LABEL[s as TimeEntry["source"]]).join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <SectionLabel className="mt-8 mb-2">Korrigeringshistorik</SectionLabel>
        <table className="staff-mobile-table">
          <thead>
            <tr>
              <th>Tidpunkt</th>
              <th>Person</th>
              <th>Typ</th>
              <th>Källa</th>
              <th>Rättar</th>
              <th>Registrerad</th>
              <th>Anteckning</th>
            </tr>
          </thead>
          <tbody>
            {journal.map((e) => (
              <tr key={e.id}>
                <td className="ind-mono" data-label="Tidpunkt">{`${svenskDatum(e.occurred_at)} ${svenskTid(e.occurred_at)}`}</td>
                <td data-label="Person">{employeeName.get(e.employee_id) ?? e.employee_id}</td>
                <td data-label="Typ">{TYPE_LABEL[e.type]}</td>
                <td data-label="Källa">{SOURCE_LABEL[e.source]}</td>
                <td className="ind-mono" data-label="Rättar">{e.corrects_entry_id ? `${e.correction_kind} ${e.corrects_entry_id.slice(0, 8)}` : "–"}</td>
                <td className="ind-mono" data-label="Registrerad">{`${svenskDatum(e.registered_at)} ${svenskTid(e.registered_at)}`}</td>
                <td data-label="Anteckning">{e.note ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <footer className="mt-8 pt-3 text-sm" style={{ borderTop: "1px solid currentColor" }}>
          Elektronisk personalliggare — {unitLabel} — utskriven {printedAt}
        </footer>
      </div>
    );
  }


  const sourceEdge = (source: string): "accent" | "neutral" | "accent-2" =>
    source === "clock" ? "accent" : source === "correction" ? "accent-2" : "neutral";

  const days = [...new Set(summaries.map((s) => s.day))].sort((a, b) => b.localeCompare(a));

  return (
    <div className="staff-light h-full overflow-auto px-3 pb-8 sm:px-5 max-md:h-auto max-md:overflow-visible">
      <div className="mx-auto max-w-[1400px]">
        <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="sl-label">Personal · journal</span>
            <h1 className="sl-h1 mt-1">Tider</h1>
            <p className="mt-1 text-[14px] sl-muted">Stämplingar från klockan, manuella efterregistreringar och rättelser.</p>
          </div>
          <div className="flex flex-wrap gap-2">
{canEdit && (
            <button type="button" className="sl-btn" onClick={() => setManualOpen(true)}>
              <Plus className="h-4 w-4" /> Efterregistrera
            </button>
)}
            <button type="button" className="sl-btn sl-btn--primary" onClick={() => void openInspector()}>
              <ShieldCheck className="h-4 w-4" /> Visa för Skatteverket
            </button>
          </div>
        </header>

        <Tabs defaultValue="stamps">
          {canEdit && <TabsList className="mb-4 h-auto flex-wrap"><TabsTrigger value="stamps" className="min-h-11">Stämplingar</TabsTrigger><TabsTrigger value="audit" className="min-h-11">Ändringslogg</TabsTrigger></TabsList>}
          {canEdit && <TabsContent value="audit"><ManualStampAudit /></TabsContent>}
          <TabsContent value="stamps">
        <><ManualClockInPanel /><ForgottenClockOutList /></>
        <div className="sl-card mb-5 p-3">{filters}</div>

      {syncFailures.length > 0 && (
        <section className="sl-card mb-5 overflow-hidden" aria-label="Offlineposter">
          <div className="border-b border-[var(--sl-line)] px-4 py-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[var(--sl-red-ink)]" />
              <h2 className="sl-h3">Offlineposter som kräver åtgärd ({syncFailures.length})</h2>
            </div>
            <p className="mt-1 text-[13px] sl-muted">
              Dessa stämplingar kunde inte synkroniseras automatiskt. Registrera dem i journalen eller avfärda dem med ett dokumenterat skäl.
            </p>
          </div>
          {syncFailures.map((item) => (
            <div key={item.id} className="sl-row flex-wrap staff-time-card">
              <div className="min-w-[220px] flex-1">
                <p className="text-[14px] font-semibold">{item.identifier_masked ?? "Offlinepost"} · {TYPE_LABEL[item.punch_type]}</p>
                <p className="text-[12.5px] sl-muted">{svenskDatum(item.occurred_at)} {svenskTid(item.occurred_at)} · {item.reason}</p>
              </div>
{canEdit && (
              <button type="button" className="sl-btn ml-auto" onClick={() => { setFailure(item); setFailureForm({ employee_id: "", note: "" }); }}>
                Hantera
              </button>
)}
            </div>
          ))}
        </section>
      )}

      <section className="sl-card mb-5 overflow-hidden" aria-label="Dagslista">
        <div className="border-b border-[var(--sl-line)] px-4 py-3"><h2 className="sl-h3">Dagslista</h2></div>
        {isLoading ? (
          <div className="px-4 py-6"><Loader2 className="h-5 w-5 animate-spin sl-muted" /></div>
        ) : summaries.length === 0 ? (
          <p className="px-4 py-6 text-[14px] sl-muted">Inga stämplingar för perioden.</p>
        ) : (
          days.map((day) => (
            <div key={day}>
              <div className="sl-group-head">{day}</div>
              {summaries
                .filter((r) => r.day === day)
                .map((r) => {
                  const key = `${r.employee_id}-${r.day}`;
                  return (
                    <div key={key} className="sl-row flex-wrap staff-time-card">
                      <Checkbox
                        checked={selected.has(key)}
                        aria-label={`Markera ${employeeName.get(r.employee_id) ?? r.employee_id}`}
                        onCheckedChange={(v) =>
                          setSelected((prev) => {
                            const next = new Set(prev);
                            if (v) next.add(key);
                            else next.delete(key);
                            return next;
                          })
                        }
                      />
                      <span className="min-w-[180px] text-[14px] font-semibold max-md:min-w-0 max-md:flex-1 max-md:break-words">{employeeName.get(r.employee_id) ?? r.employee_id}</span>
                      <span className="sl-num text-[14px]">{hhmm(r.first_in)} – {hhmm(r.last_out)}</span>
                      <span className="sl-num text-[13px] sl-muted">rast {durationLabel(r.break_seconds)}</span>
                      <span className="sl-num text-[14px]">{durationLabel(r.work_seconds)}</span>
                      <StampEditButton employeeId={r.employee_id} employeeName={employeeName.get(r.employee_id) ?? ""} day={r.day} />
                      <span className="ml-auto flex flex-wrap gap-2 max-md:ml-0 max-md:w-full">
                        {r.sources.map((s) => (
                          <StatusPill key={s} tone={s === "clock" ? "ok" : s === "correction" ? "info" : "neutral"}>
                            {SOURCE_LABEL[s as TimeEntry["source"]]}
                          </StatusPill>
                        ))}
                      </span>
                    </div>
                  );
                })}
            </div>
          ))
        )}
        {selected.size > 0 && (
          <p className="px-4 py-3 text-[13px] sl-muted">{selected.size} rader markerade.</p>
        )}
      </section>

      <section className="sl-card overflow-hidden" aria-label="Journal">
        <div className="flex flex-wrap items-center gap-3 border-b border-[var(--sl-line)] px-4 py-3">
          <h2 className="sl-h3">Journal ({effective.length})</h2>
          {hiddenCount > 0 && (
            <button type="button" className="sl-btn ml-auto" onClick={() => setShowVoided((v) => !v)}>
              {showVoided ? "Dölj makulerade" : `Visa makulerade (${hiddenCount})`}
            </button>
          )}
        </div>
        {journal.map((e) => {
          const isEffective = effectiveIds.has(e.id);
          return (
            <div key={e.id} className={`sl-row flex-wrap staff-time-card ${isEffective ? "" : "line-through opacity-60"}`}>
              <span className="sl-num min-w-[130px] text-[13px]">{`${svenskDatum(e.occurred_at)} ${svenskTid(e.occurred_at)}`}</span>
              <span className="min-w-[170px] text-[14px] font-semibold max-md:w-full max-md:min-w-0 max-md:break-words">{employeeName.get(e.employee_id) ?? e.employee_id}</span>
              <span className="text-[13px]">{TYPE_LABEL[e.type]}</span>
              <StatusPill tone={e.source === "clock" ? "ok" : e.source === "correction" ? "info" : "neutral"}>
                {SOURCE_LABEL[e.source]}
              </StatusPill>
              {e.corrects_entry_id && (() => {
                const orig = entries.find((o) => o.id === e.corrects_entry_id);
                return (
                  <span className="text-[13px] sl-muted max-md:w-full">
                    {orig && e.correction_kind === "replace" ? <>Ändrad: <s className="font-mono">{svenskTid(orig.occurred_at)}</s> → <span className="font-mono">{svenskTid(e.occurred_at)}</span></> : <>ersätter {e.correction_kind} · {e.corrects_entry_id.slice(0, 8)}</>}
                    {" "}· {svenskDatum(e.registered_at)} {svenskTid(e.registered_at)}{e.created_by ? ` · av ${userName.get(e.created_by) ?? "okänd"}` : ""}
                  </span>
                );
              })()}
              {e.note && <span className="text-[13px] sl-muted max-md:w-full max-md:break-words">{e.note}</span>}
{canEdit && (
              <button type="button" className="sl-btn ml-auto" onClick={() => openCorrection(e)}>
                <Pencil className="h-3.5 w-3.5" /> Rätta
              </button>
)}
            </div>
          );
        })}
      </section>
          </TabsContent>
        </Tabs>
      </div>


      {/* Misslyckad offlinestämpling */}
      <Dialog open={Boolean(failure)} onOpenChange={(open) => !open && setFailure(null)}>
        <DialogContent className="dialog-mobile-full">
          <DialogHeader>
            <DialogTitle>Hantera offlinepost</DialogTitle>
          </DialogHeader>
          {failure && (
            <div className="space-y-4">
              <div className="rounded-md border border-border/60 bg-muted/30 p-3 text-sm">
                <p className="font-medium">{TYPE_LABEL[failure.punch_type]} · {svenskDatum(failure.occurred_at)} {svenskTid(failure.occurred_at)}</p>
                <p className="mt-1 text-muted-foreground">{failure.reason}</p>
              </div>
              <div className="space-y-1">
                <Label>Person</Label>
                <Select value={failureForm.employee_id} onValueChange={(v) => setFailureForm((f) => ({ ...f, employee_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Välj person" /></SelectTrigger>
                  <SelectContent>
                    {employees.map((e) => <SelectItem key={e.id} value={e.id}>{e.first_name} {e.last_name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Åtgärdsanteckning</Label>
                <Input value={failureForm.note} onChange={(e) => setFailureForm((f) => ({ ...f, note: e.target.value }))} placeholder="Varför registreras eller avfärdas posten?" />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2 sm:justify-between">
            <Button variant="ghost" className="text-destructive" onClick={() => void submitFailureDismissal()} disabled={dismissFailure.isPending || !failureForm.note.trim()}>
              Avfärda med skäl
            </Button>
            <Button onClick={() => void submitFailureRegistration()} disabled={registerFailure.isPending || !failureForm.employee_id}>
              Registrera i journal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manuell efterregistrering */}
      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent className="dialog-mobile-full">
          <DialogHeader>
            <DialogTitle>Efterregistrera stämpling</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Person</Label>
              <Select
                value={form.employee_id}
                onValueChange={(v) => setForm((f) => ({ ...f, employee_id: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Välj person" />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.first_name} {e.last_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-2 max-md:grid-cols-1">
              <div className="space-y-1">
                <Label>Typ</Label>
                <Select
                  value={form.type}
                  onValueChange={(v) => setForm((f) => ({ ...f, type: v as TimeEntry["type"] }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(TYPE_LABEL) as TimeEntry["type"][]).map((t) => (
                      <SelectItem key={t} value={t}>
                        {TYPE_LABEL[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Datum</Label>
                <Input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>Tid</Label>
                <Input
                  type="time"
                  value={form.time}
                  onChange={(e) => setForm((f) => ({ ...f, time: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Anteckning</Label>
              <Input value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={submitManual} disabled={createEntry.isPending || !form.employee_id}>
              Spara
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Korrigering */}
      <Dialog open={Boolean(correcting)} onOpenChange={() => setCorrecting(null)}>
        <DialogContent className="dialog-mobile-full">
          <DialogHeader>
            <DialogTitle>Rätta stämpling</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Originalet ligger kvar i journalen. Rättelsen sparas som en ny rad med referens till
            originalet.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label>Datum</Label>
              <Input
                type="date"
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Tid</Label>
              <Input
                type="time"
                value={form.time}
                onChange={(e) => setForm((f) => ({ ...f, time: e.target.value }))}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Orsak</Label>
            <Input value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} />
          </div>
          <DialogFooter>
            <Button variant="ghost" className="text-destructive" onClick={() => submitCorrection("void")}>
              Ogiltigförklara
            </Button>
            <Button onClick={() => submitCorrection("replace")} disabled={createEntry.isPending}>
              Spara rättelse
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
