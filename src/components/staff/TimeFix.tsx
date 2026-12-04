import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCanEditStamps } from "@/hooks/useCanEditStamps";
import { useEmployees } from "@/hooks/useEmployees";
import { useStores } from "@/hooks/useStores";
import { useStaffAuth } from "@/contexts/StaffAuthContext";
import type { TimeEntry } from "@/hooks/useClock";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ManualStampAudit } from "@/components/staff/ManualStampAudit";
import { breakMinutes, buildTimeFix, timeSegments } from "@/lib/timeFix";
import { stockholmDay, toLocalInput } from "@/lib/forgottenClockOut";
import { durationLabel, TYPE_LABEL, summarizeDays } from "@/lib/timeEntries";
import { previewStamp, saveStamp, signedNumber, hasStampReason, normalizeStampReason } from "@/lib/manualStampRetro";

export type TimeFixPrefill = { employeeId?: string; employeeName?: string; day?: string; storeId?: string | null };
type Shift = { id: string; start_time: string; end_time: string; break_minutes: number | null; store_id: string | null };
type DayData = { entries: TimeEntry[]; shifts: Shift[]; work: { minutes: number; break: number }; payroll?: { paid: boolean; period: string } | null };
const reasons = ["Glömde stämpla in", "Glömde stämpla ut", "Klockan krånglade", "Fel tid"];
const time = (value?: string | null) => value ? toLocalInput(value).slice(11, 16) : "";
const timeline = (rows: { type: TimeEntry["type"]; occurred_at: string }[]) => rows.map((r, i) => r.type === "rast_slut" ? `–${time(r.occurred_at)}` : `${i ? " – " : ""}${r.type === "rast_start" ? "Rast" : TYPE_LABEL[r.type]} ${time(r.occurred_at)}`).join("") || "Ingen stämpling";
const dateLabel = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm", day: "numeric", month: "long", year: "numeric" });

export function TimeFixButton({ label = "Rätta tider", ...prefill }: TimeFixPrefill & { label?: string }) {
  const can = useCanEditStamps();
  const [open, setOpen] = useState(false);
  if (!can) return null;
  return <><Button variant={label === "Rätta" ? "outline" : "default"} className="min-h-12 shrink-0" onClick={() => setOpen(true)}><Pencil className="mr-2 h-4 w-4" />{label}</Button>{open && <TimeFixDialog prefill={prefill} onClose={() => setOpen(false)} />}</>;
}

export function TimeFixDialog({ prefill = {}, onClose }: { prefill?: TimeFixPrefill; onClose: () => void }) {
  const can = useCanEditStamps();
  const { staff } = useStaffAuth();
  const { data: employees = [], isLoading, error } = useEmployees(true);
  const [employeeId, setEmployeeId] = useState(prefill.employeeId ?? "");
  const [day, setDay] = useState(prefill.day ?? stockholmDay(new Date()));
  const [search, setSearch] = useState("");
  const recentKey = `time-fix-recent:${staff?.user_id ?? ""}`;
  const [recent, setRecent] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(recentKey) ?? "[]"); } catch { return []; } });
  const people = useMemo(() => employees.filter((e) => `${e.first_name} ${e.last_name}`.toLocaleLowerCase("sv-SE").includes(search.toLocaleLowerCase("sv-SE"))).sort((a, b) => {
    const ai = recent.indexOf(a.id), bi = recent.indexOf(b.id);
    return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi) || `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`, "sv-SE");
  }), [employees, recent, search]);
  const chosen = employees.find((e) => e.id === employeeId);
  const name = chosen ? `${chosen.first_name} ${chosen.last_name}` : prefill.employeeName ?? "";
  const selectPerson = (id: string) => {
    setEmployeeId(id); setSearch("");
    const updated = [id, ...recent.filter((r) => r !== id)].slice(0, 8); setRecent(updated);
    try { localStorage.setItem(recentKey, JSON.stringify(updated)); } catch { /* Recent names are optional. */ }
  };
  if (!can) return null;
  return <Dialog open onOpenChange={(open) => !open && onClose()}><DialogContent className="staff-light w-[calc(100%-1.5rem)] max-w-2xl max-h-[90vh] supports-[height:100dvh]:max-h-[90dvh] overflow-y-auto overflow-x-hidden p-4 sm:p-6 max-md:h-[100vh] supports-[height:100dvh]:max-md:h-[100dvh] max-md:max-h-[100vh] supports-[height:100dvh]:max-md:max-h-[100dvh] max-md:w-full max-md:max-w-none max-md:rounded-none max-md:!top-0 max-md:!left-0 max-md:!translate-x-0 max-md:!translate-y-0">
    <DialogHeader><DialogTitle>Rätta tider</DialogTitle><DialogDescription>{employeeId ? name : "Välj person"}</DialogDescription></DialogHeader>
    <Tabs defaultValue="fix" className="min-w-0"><TabsList className="h-auto w-full"><TabsTrigger value="fix" className="min-h-12 flex-1">Rätta tider</TabsTrigger><TabsTrigger value="log" className="min-h-12 flex-1">Ändringslogg</TabsTrigger></TabsList>
      <TabsContent value="fix" className="space-y-5">
        <section className="space-y-2"><h2 className="text-sm font-semibold">1. Person</h2>
          {employeeId ? <div className="flex min-w-0 flex-wrap items-center justify-between gap-2"><strong className="min-w-0 break-words">{name || "Hämtar namn…"}</strong><Button variant="outline" className="min-h-12" onClick={() => setEmployeeId("")}>Byt person</Button></div> : <>
            <div className="relative"><Search className="pointer-events-none absolute left-3 top-4 h-4 w-4 text-muted-foreground" /><Input autoFocus aria-label="Sök person" placeholder="Sök på namn" className="h-12 pl-10" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
            {isLoading && <p role="status">Hämtar personer…</p>}{error && <p role="alert" className="text-destructive">Personerna kunde inte hämtas.</p>}
            <div className="max-h-60 overflow-y-auto divide-y divide-border">{people.slice(0, search ? 100 : 20).map((e) => <Button key={e.id} variant="ghost" className="min-h-12 h-auto w-full justify-start whitespace-normal text-left" onClick={() => selectPerson(e.id)}>{e.first_name} {e.last_name}{recent.includes(e.id) && <span className="ml-auto shrink-0 pl-2 text-xs text-muted-foreground">Senast vald</span>}</Button>)}</div>
            {!isLoading && !error && !people.length && <p className="text-sm text-muted-foreground">Ingen person hittades.</p>}
          </>}
        </section>
        <section className="min-w-0 space-y-2"><Label htmlFor="fix-day" className="font-semibold">2. Dag</Label><Input id="fix-day" type="date" aria-label="Dag" max={stockholmDay(new Date())} value={day} onChange={(e) => setDay(e.target.value)} className="h-12 min-w-0 w-full" /><p className="text-sm text-muted-foreground">{day && dateLabel(day)}</p></section>
        {employeeId && day && <TimeFixDay key={`${employeeId}:${day}`} employeeId={employeeId} day={day} storeId={prefill.storeId} onSaved={onClose} />}
      </TabsContent>
      <TabsContent value="log"><ManualStampAudit employeeId={employeeId || undefined} /></TabsContent>
    </Tabs>
  </DialogContent></Dialog>;
}

function TimeFixDay({ employeeId, day, storeId, onSaved }: { employeeId: string; day: string; storeId?: string | null; onSaved: () => void }) {
  const q = useQuery({ queryKey: ["time_fix_day", employeeId, day], queryFn: async () => {
    const { data, error } = await supabase.rpc("manual_stamp_day_view", { _employee: employeeId, _day: day });
    if (error) throw error;
    return data as unknown as DayData;
  }, staleTime: 0, refetchOnWindowFocus: false });
  if (q.isLoading || q.isFetching) return <p role="status">Hämtar pass och tider…</p>;
  if (q.error) return <p role="alert" className="text-destructive">{q.error.message}</p>;
  if (!q.data) return null;
  return <TimeFixFields key={q.data.entries.map((e) => e.id).join(",")} data={q.data} employeeId={employeeId} day={day} storeId={storeId} onSaved={onSaved} />;
}

function TimeFixFields({ data, employeeId, day, storeId, onSaved }: { data: DayData; employeeId: string; day: string; storeId?: string | null; onSaved: () => void }) {
  const qc = useQueryClient();
  const { data: stores = [] } = useStores();
  const segments = useMemo(() => timeSegments(data.entries), [data.entries]);
  const [index, setIndex] = useState(0);
  const segment = segments[index] ?? [];
  const shift = data.shifts[index] ?? data.shifts[0];
  const initial = (selected: TimeEntry[], planned?: Shift) => ({ in: time(selected.find((e) => e.type === "in")?.occurred_at) || planned?.start_time.slice(0, 5) || "", out: time(selected.find((e) => e.type === "ut")?.occurred_at) || planned?.end_time.slice(0, 5) || "", minutes: selected.length ? Number(breakMinutes(selected).toFixed(2)) : planned?.break_minutes ?? 0, breakStart: time(selected.find((e) => e.type === "rast_start")?.occurred_at), resetBreak: false });
  const [form, setForm] = useState(() => initial(segment, shift));
  const [workplace, setWorkplace] = useState(storeId ?? segment[0]?.store_id ?? shift?.store_id ?? "");
  const [note, setNote] = useState("");
  const [more, setMore] = useState(false);
  let result: ReturnType<typeof buildTimeFix>;
  try { result = buildTimeFix(data.entries, segment, day, form.in, form.out, Number(form.minutes), form.breakStart, form.resetBreak); }
  catch { result = { ok: false, error: "Kontrollera tiderna." }; }
  const desired = result.ok ? result.rows : [];
  const payload = { employee_id: employeeId, day, store_id: workplace, expected_ids: data.entries.map((e) => e.id), rows: desired };
  const reason = normalizeStampReason(note);
  const reasonValid = hasStampReason(note);
  const requestKey = JSON.stringify({ payload, reason });
  const [debounced, setDebounced] = useState("");
  useEffect(() => { const timer = setTimeout(() => setDebounced(requestKey), 350); return () => clearTimeout(timer); }, [requestKey]);
  const enabled = reasonValid && result.ok && result.changed && requestKey === debounced && Boolean(workplace || desired.every((e) => e.id));
  const preview = useQuery({ queryKey: ["time_fix_preview", requestKey], enabled, queryFn: () => previewStamp("day", payload, reason), retry: false, staleTime: 0, refetchOnWindowFocus: false });
  const ready = enabled && !preview.isFetching && !preview.error && Boolean(preview.data?.token);
  const paid = ready ? preview.data?.changes.filter((c) => c.paid) ?? [] : [];
  const after = ready ? preview.data?.changes[0]?.after.minutes : null;
  const localSeconds = summarizeDays(desired.map((e, i) => ({ ...e, id: `preview-${i}`, employee_id: employeeId, corrects_entry_id: null, correction_kind: null }) as TimeEntry)).reduce((sum, d) => sum + d.work_seconds, 0);
  const save = useMutation({ mutationFn: async () => {
    if (!reasonValid) throw new Error("Skriv en orsak (minst 3 tecken)");
    if (!ready) throw new Error("Vänta tills sammanfattningen är klar.");
    return saveStamp("day", payload, reason, preview.data?.token);
  }, onSuccess: () => { toast.success("Tiderna är sparade"); void qc.invalidateQueries(); onSaved(); }, onError: (e: Error) => toast.error(e.message) });
  const changeSegment = (i: number) => { setIndex(i); const rows = segments[i] ?? []; const s = data.shifts[i] ?? data.shifts[0]; setForm(initial(rows, s)); setWorkplace(rows[0]?.store_id ?? s?.store_id ?? workplace); };
  return <section className="min-w-0 space-y-4">
    <div className="space-y-2 border-y border-border py-3">
      <p className="text-sm"><span className="font-medium">Schema:</span> {data.shifts.length ? data.shifts.map((s) => `${s.start_time.slice(0, 5)}–${s.end_time.slice(0, 5)}${s.break_minutes ? ` · rast ${s.break_minutes} min` : ""}`).join(" / ") : "Inget schemalagt pass"}</p>
      <p className="break-words text-sm"><span className="font-medium">Nu:</span> <span className="font-mono tabular-nums">{timeline(data.entries)}</span></p>
    </div>
    {data.payroll?.paid && <p className="border-l-4 border-primary bg-muted p-3 text-sm">Lönen för {data.payroll.period} är redan granskad, exporterad eller låst. Ändringen läggs på nästa lön.</p>}
    <h2 className="text-sm font-semibold">3. Tider</h2>
    {segments.length > 1 && <div className="flex flex-wrap gap-2">{segments.map((rows, i) => <Button key={rows[0]?.id ?? i} variant={index === i ? "default" : "outline"} className="min-h-12" onClick={() => changeSegment(i)}>Pass {i + 1}: {time(rows[0]?.occurred_at)}{rows.find((e) => e.type === "ut") ? `–${time(rows.find((e) => e.type === "ut")?.occurred_at)}` : ""}</Button>)}</div>}
    <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3">
      <Label className="min-w-0 space-y-2">In<Input aria-label="In" type="time" className="h-14 min-w-0 w-full text-lg font-mono" value={form.in} onChange={(e) => setForm({ ...form, in: e.target.value })} /></Label>
      <Label className="min-w-0 space-y-2">Ut<Input aria-label="Ut" type="time" className="h-14 min-w-0 w-full text-lg font-mono" value={form.out} onChange={(e) => setForm({ ...form, out: e.target.value })} /></Label>
      <Label className="col-span-2 min-w-0 space-y-2 sm:col-span-1">Rast (minuter)<Input aria-label="Rast (minuter)" type="number" inputMode="decimal" min="0" step="any" className="h-14 min-w-0 w-full text-lg font-mono" value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value === "" ? 0 : Number(e.target.value) })} /></Label>
    </div>
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" className="min-h-12" disabled={!shift} onClick={() => { if (shift) setForm({ in: shift.start_time.slice(0, 5), out: shift.end_time.slice(0, 5), minutes: shift.break_minutes ?? 0, breakStart: "", resetBreak: true }); }}>Använd schemat</Button>
      <Button variant="outline" className="min-h-12" onClick={() => setForm({ ...form, minutes: 0, breakStart: "", resetBreak: true })}>Ingen rast</Button>
      <Button variant="outline" className="min-h-12" disabled={day !== stockholmDay(new Date())} onClick={() => setForm({ ...form, out: time(new Date().toISOString()) })}>Ut = nu</Button>
    </div>
    <Button variant="ghost" className="min-h-12" aria-expanded={more} onClick={() => setMore(!more)}>Rastens start / fler pass</Button>
    {more && <div className="space-y-3">
      <Label className="block space-y-2">Rasten började<Input aria-label="Rasten började" type="time" value={form.breakStart} className="h-12 min-w-0" onChange={(e) => setForm({ ...form, breakStart: e.target.value })} /></Label>
      <Button variant="outline" className="min-h-12" onClick={() => { setIndex(segments.length); setForm({ in: "", out: "", minutes: 0, breakStart: "", resetBreak: true }); }}>Lägg till ett pass till</Button>
      {segment.length > 0 && <Button variant="outline" className="ml-2 min-h-12" onClick={() => setForm({ in: "", out: "", minutes: 0, breakStart: "", resetBreak: true })}>Ta bort det här passet</Button>}
    </div>}
    {desired.some((e) => !e.id) && <Label className="block min-w-0 space-y-2">Arbetsplats<Select value={workplace} onValueChange={setWorkplace}><SelectTrigger aria-label="Arbetsplats" className="h-12 min-w-0"><SelectValue placeholder="Välj arbetsplats" /></SelectTrigger><SelectContent>{stores.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select></Label>}
    <p className="text-sm" aria-live="polite">Arbetad tid: <span className="font-mono tabular-nums">{durationLabel(data.work.minutes * 60)} → <strong>{result.ok ? durationLabel(after === null || after === undefined ? localSeconds : after * 60) : "–"}</strong></span>{!form.out && form.in && " · Passet är inte avslutat"}{!ready && result.ok && result.changed && " · räknas för lönen när kontrollen är klar"}</p>
    <Label className="block space-y-2">Orsak <span className="font-normal text-muted-foreground">(obligatoriskt)</span><Textarea aria-label="Orsak" required minLength={3} placeholder="Välj ett förslag eller skriv minst 3 tecken" value={note} onChange={(e) => setNote(e.target.value)} className="min-h-20" /></Label>
    <div className="flex flex-wrap gap-2">{reasons.map((reason) => <Button key={reason} variant={note === reason ? "secondary" : "outline"} className="min-h-12 h-auto whitespace-normal" onClick={() => setNote(reason)}>{reason}</Button>)}</div>
    <div className="space-y-2 border-t border-border pt-4" aria-live="polite">
      {result.ok === false && <p role="alert" className="text-sm text-destructive">{result.error}</p>}
      {preview.error && enabled && <p role="alert" className="break-words text-sm text-destructive">{preview.error.message}</p>}
      {result.ok && !result.changed && <p className="text-sm text-muted-foreground">Inga tider är ändrade.</p>}
      {reasonValid && result.ok && result.changed && !ready && !preview.error && <p role="status" className="text-sm text-muted-foreground">Kontrollerar tid och lön…</p>}
      {ready && <><p className="break-words text-sm font-medium">Du sparar: {dateLabel(day)} · {timeline(desired)}</p>
        {paid.map((c) => <div key={`${c.day}:${c.employee_id}`} className="space-y-1 border-l-4 border-primary bg-muted p-3 text-sm"><p className="font-semibold">Lönen för {c.period} är redan granskad, exporterad eller låst.</p><p>{signedNumber(c.hours_diff ?? 0, 1)} h ≈ {signedNumber(c.amount_diff ?? 0, 2)} kr läggs på nästa lön.</p><p className="text-muted-foreground">När du trycker Spara bekräftar du efterjusteringen. Den tidigare lönen ändras inte.</p>{Object.entries(c.ob_diff ?? {}).some(([, v]) => v !== 0) && <p>OB: {Object.entries(c.ob_diff ?? {}).filter(([, v]) => v !== 0).map(([pct, h]) => `${pct} %: ${signedNumber(h, 2)} h`).join(" · ")}</p>}</div>)}</>}
      <Button className="h-14 w-full text-base" disabled={!reasonValid || !ready || save.isPending} onClick={() => save.mutate()}>{save.isPending ? "Sparar…" : !reasonValid ? "Skriv en orsak" : "Spara"}</Button>
    </div>
  </section>;
}
