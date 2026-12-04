import { useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCanEditStamps } from "@/hooks/useCanEditStamps";
import { useStores } from "@/hooks/useStores";
import { useStaffAuth } from "@/contexts/StaffAuthContext";
import type { TimeEntry } from "@/hooks/useClock";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { breakMinutes, buildTimeFix, timeSegments, clockInStart, initialOut } from "@/lib/timeFix";
import { stockholmDay, toLocalInput } from "@/lib/forgottenClockOut";
import { durationLabel, TYPE_LABEL, summarizeDays } from "@/lib/timeEntries";
import { previewStamp, saveStamp, signedNumber, hasStampReason, normalizeStampReason } from "@/lib/manualStampRetro";
import { TimeFixDays } from "@/components/staff/TimeFixDays";
import { dayWorkplace, workplaceFixRows } from "@/lib/timeFixDays";

export type TimeFixPrefill = { employeeId?: string; employeeName?: string; day?: string; storeId?: string | null; clockIn?: boolean };
type Shift = { id: string; start_time: string; end_time: string; break_minutes: number | null; store_id: string | null };
type DayData = { entries: TimeEntry[]; shifts: Shift[]; work: { minutes: number; break: number }; payroll?: { paid: boolean; period: string } | null };
const reasons = ["Glömde stämpla in", "Glömde stämpla ut", "Klockan krånglade", "Fel tid"];
const time = (value?: string | null) => value ? toLocalInput(value).slice(11, 16) : "";
const timeline = (rows: { type: TimeEntry["type"]; occurred_at: string }[]) => rows.map((r, i) => r.type === "rast_slut" ? `–${time(r.occurred_at)}` : `${i ? " – " : ""}${r.type === "rast_start" ? "Rast" : TYPE_LABEL[r.type]} ${time(r.occurred_at)}`).join("") || "Ingen stämpling";
const dateLabel = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm", day: "numeric", month: "long", year: "numeric" });

export function TimeFixButton({ label = "Rätta tider", ...prefill }: TimeFixPrefill & { label?: string }) {
  const can = useCanEditStamps();
  const navigate = useNavigate();
  if (!can) return null;
  return <Button variant={label === "Rätta" ? "outline" : "default"} className="min-h-12 shrink-0" onClick={() => {
    const params = new URLSearchParams();
    if (prefill.employeeId) params.set("person", prefill.employeeId);
    if (prefill.day) params.set("dag", prefill.day);
    if (prefill.storeId) params.set("butik", prefill.storeId);
    if (prefill.clockIn) params.set("in", "1");
    params.set("val", String(Date.now()));
    navigate(`/efterstamplingar?${params}`);
  }}><Pencil className="mr-2 h-4 w-4" />{label}</Button>;
}

export function TimeFixView({ prefill = {} }: { prefill?: TimeFixPrefill }) {
  const can = useCanEditStamps();
  const { staff } = useStaffAuth();
  const { data: employees = [], isLoading, error } = useQuery({ queryKey: ["time_fix_active_people"], enabled: can, queryFn: async () => {
    const people: { id: string; first_name: string; last_name: string; is_active: boolean }[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabase.from("employees").select("id,first_name,last_name,is_active").eq("is_active", true).eq("is_test", false).order("first_name").order("last_name").order("id").range(offset, offset + 499);
      if (error) throw error;
      people.push(...(data ?? []));
      if ((data ?? []).length < 500) return people;
    }
  } });
  const [employeeId, setEmployeeId] = useState(prefill.employeeId ?? "");
  const [day, setDay] = useState(prefill.day ?? "");
  const [search, setSearch] = useState("");
  const recentKey = `time-fix-recent:${staff?.user_id ?? ""}`;
  const [recent, setRecent] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(recentKey) ?? "[]"); } catch { return []; } });
  const people = useMemo(() => employees.filter((e) => e.is_active && `${e.first_name} ${e.last_name}`.toLocaleLowerCase("sv-SE").includes(search.trim().toLocaleLowerCase("sv-SE"))).sort((a, b) => {
    const ai = recent.indexOf(a.id), bi = recent.indexOf(b.id);
    return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi) || `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`, "sv-SE");
  }), [employees, recent, search]);
  const chosen = employees.find((e) => e.id === employeeId);
  const name = chosen ? `${chosen.first_name} ${chosen.last_name}` : prefill.employeeName ?? "";
  const selectPerson = (id: string) => {
    setEmployeeId(id); setSearch(""); setDay("");
    const updated = [id, ...recent.filter((r) => r !== id)].slice(0, 8); setRecent(updated);
    try { localStorage.setItem(recentKey, JSON.stringify(updated)); } catch { /* Recent names are optional. */ }
  };
  if (!can) return null;
  return <div className="min-w-0 space-y-5">
        <section className="space-y-2"><h2 className="text-sm font-semibold">Person</h2>
          {employeeId ? <div className="flex min-w-0 flex-wrap items-center justify-between gap-2"><strong className="min-w-0 break-words">{name || "Hämtar namn…"}</strong><Button variant="outline" className="min-h-12" onClick={() => setEmployeeId("")}>Byt person</Button></div> : <>
            <div className="relative"><Search className="pointer-events-none absolute left-3 top-4 h-4 w-4 text-muted-foreground" /><Input autoFocus aria-label="Sök person" placeholder="Sök på namn" className="h-12 pl-10" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
            {isLoading && <p role="status">Hämtar personer…</p>}{error && <p role="alert" className="text-destructive">Personerna kunde inte hämtas.</p>}
            <div className="max-h-80 overflow-y-auto divide-y divide-border">{people.map((e) => <Button key={e.id} variant="ghost" className="min-h-12 h-auto mob:h-auto w-full justify-start whitespace-normal text-left" onClick={() => selectPerson(e.id)}>{e.first_name} {e.last_name}{recent.includes(e.id) && <span className="ml-auto shrink-0 pl-2 text-xs text-muted-foreground">Senast vald</span>}</Button>)}</div>
            {!isLoading && !error && !people.length && <p className="text-sm text-muted-foreground">Ingen person hittades.</p>}
          </>}
        </section>
        {employeeId && <>
          <TimeFixDays key={employeeId} employeeId={employeeId} day={day || stockholmDay(new Date())} onSelect={setDay} />
          <section className="min-w-0 space-y-2"><Label htmlFor="fix-day" className="font-semibold">Dag att rätta</Label><Input id="fix-day" type="date" aria-label="Dag" max={stockholmDay(new Date())} value={day} onChange={(e) => setDay(e.target.value)} className="h-12 min-w-0 w-full" /><p className="text-sm text-muted-foreground">{day && dateLabel(day)}</p></section>
          {day && (day <= stockholmDay(new Date()) ? <TimeFixDay key={`${employeeId}:${day}`} employeeId={employeeId} day={day} storeId={prefill.storeId} clockIn={prefill.clockIn} onSaved={() => {}} /> : <p className="text-sm text-muted-foreground">Kommande pass kan inte efterregistreras.</p>)}
        </>}
  </div>;
}

function TimeFixDay({ employeeId, day, storeId, clockIn, onSaved }: { employeeId: string; day: string; storeId?: string | null; clockIn?: boolean; onSaved: () => void }) {
  const q = useQuery({ queryKey: ["time_fix_day", employeeId, day], queryFn: async () => {
    const { data, error } = await supabase.rpc("manual_stamp_day_view", { _employee: employeeId, _day: day });
    if (error) throw error;
    return data as unknown as DayData;
  }, staleTime: 0, refetchOnWindowFocus: false });
  if (q.isLoading || q.isFetching) return <p role="status">Hämtar pass och tider…</p>;
  if (q.error) return <p role="alert" className="text-destructive">{q.error.message}</p>;
  if (!q.data) return null;
  return <TimeFixFields key={q.data.entries.map((e) => e.id).join(",")} data={q.data} employeeId={employeeId} day={day} storeId={storeId} clockIn={clockIn} onSaved={onSaved} />;
}

function TimeFixFields({ data, employeeId, day, storeId, clockIn, onSaved }: { data: DayData; employeeId: string; day: string; storeId?: string | null; clockIn?: boolean; onSaved: () => void }) {
  const qc = useQueryClient();
  const { data: stores = [] } = useStores();
  const segments = useMemo(() => timeSegments(data.entries), [data.entries]);
  const [index, setIndex] = useState(0);
  const segment = segments[index] ?? [];
  const shift = data.shifts[index] ?? data.shifts[0];
  const initial = (selected: TimeEntry[], planned?: Shift) => ({ in: time(selected.find((e) => e.type === "in")?.occurred_at) || (day === stockholmDay(new Date()) ? clockInStart(day, planned?.start_time) : planned?.start_time.slice(0, 5)) || "", out: clockIn && !selected.length ? "" : initialOut(day, selected.find((e) => e.type === "ut")?.occurred_at, planned?.end_time), minutes: clockIn && !selected.length ? 0 : selected.length ? Number(breakMinutes(selected).toFixed(2)) : planned?.break_minutes ?? 0, breakStart: time(selected.find((e) => e.type === "rast_start")?.occurred_at), resetBreak: false });
  const [form, setForm] = useState(() => initial(segment, shift));
  const [workplace, setWorkplace] = useState(dayWorkplace(segment, shift));
  const [note, setNote] = useState(clockIn ? "Glömde stämpla in" : "");
  const [more, setMore] = useState(false);
  let result: ReturnType<typeof buildTimeFix>;
  try { result = buildTimeFix(data.entries, segment, day, form.in, form.out, Number(form.minutes), form.breakStart, form.resetBreak); }
  catch { result = { ok: false, error: "Kontrollera tiderna." }; }
  const placed = workplaceFixRows(result.ok ? result.rows : [], segment, workplace);
  const desired = placed.rows;
  const changed = result.ok && (result.changed || placed.moved);
  const payload = { employee_id: employeeId, day, store_id: workplace, expected_ids: data.entries.map((e) => e.id), rows: desired };
  const reason = normalizeStampReason(note);
  const reasonValid = hasStampReason(note);
  const requestKey = JSON.stringify({ payload, reason });
  const [debounced, setDebounced] = useState("");
  useEffect(() => { const timer = setTimeout(() => setDebounced(requestKey), 350); return () => clearTimeout(timer); }, [requestKey]);
  const enabled = reasonValid && result.ok && changed && requestKey === debounced && Boolean(workplace || desired.every((e) => e.id));
  const preview = useQuery({ queryKey: ["time_fix_preview", requestKey], enabled, queryFn: () => previewStamp("day", payload, reason), retry: false, staleTime: 0, refetchOnWindowFocus: false });
  const ready = enabled && !preview.isFetching && !preview.error && Boolean(preview.data?.token);
  const paid = ready ? preview.data?.changes.filter((c) => c.paid && c.amount_diff !== null) ?? [] : [];
  const after = ready ? preview.data?.changes[0]?.after.minutes : null;
  const localSeconds = summarizeDays(desired.map((e, i) => ({ ...e, id: `preview-${i}`, employee_id: employeeId, corrects_entry_id: null, correction_kind: null }) as TimeEntry)).reduce((sum, d) => sum + d.work_seconds, 0);
  const save = useMutation({ mutationFn: async () => {
    if (!reasonValid) throw new Error("Skriv en orsak (minst 3 tecken)");
    if (!ready) throw new Error("Vänta tills sammanfattningen är klar.");
    return saveStamp("day", payload, reason, preview.data?.token);
  }, onSuccess: () => { toast.success("Tiderna är sparade"); void qc.invalidateQueries(); onSaved(); }, onError: (e: Error) => toast.error(e.message) });
  const punchIn = useMutation({ mutationFn: async () => {
    if (!reasonValid) throw new Error("Skriv en orsak (minst 3 tecken)");
    const built = buildTimeFix(data.entries, segment, day, form.in || clockInStart(day, shift?.start_time), "", 0, "", true);
    if (built.ok === false) throw new Error(built.error);
    const onlyIn = { ...payload, rows: workplaceFixRows(built.rows, segment, workplace).rows };
    const checked = await previewStamp("day", onlyIn, reason);
    return saveStamp("day", onlyIn, reason, checked.token);
  }, onSuccess: () => { toast.success("Instämplingen är sparad"); void qc.invalidateQueries(); onSaved(); }, onError: (e: Error) => toast.error(e.message) });
  const changeSegment = (i: number) => { setIndex(i); const rows = segments[i] ?? []; const s = data.shifts[i] ?? data.shifts[0]; setForm(initial(rows, s)); setWorkplace(dayWorkplace(rows, s)); };
  return <section className="min-w-0 space-y-4">
    <div className="space-y-2 border-y border-border py-3">
      <p className="text-sm"><span className="font-medium">Schema:</span> {data.shifts.length ? data.shifts.map((s) => `${s.start_time.slice(0, 5)}–${s.end_time.slice(0, 5)}${s.break_minutes ? ` · rast ${s.break_minutes} min` : ""}`).join(" / ") : "Inget schemalagt pass"}</p>
      <p className="break-words text-sm"><span className="font-medium">Nu:</span> <span className="font-mono tabular-nums">{timeline(data.entries)}</span></p>
    </div>
    {data.payroll?.paid && <p className="border-l-4 border-primary bg-muted p-3 text-sm">Lönen för {data.payroll.period} är redan granskad, exporterad eller låst. {form.in && !form.out ? "Efterjusteringen räknas när Ut finns." : "Ändringen läggs på nästa lön."}</p>}
    <h2 className="text-sm font-semibold">3. Tider</h2>
    {segments.length > 1 && <div className="flex flex-wrap gap-2">{segments.map((rows, i) => <Button key={rows[0]?.id ?? i} variant={index === i ? "default" : "outline"} className="min-h-12" onClick={() => changeSegment(i)}>Pass {i + 1}: {time(rows[0]?.occurred_at)}{rows.find((e) => e.type === "ut") ? `–${time(rows.find((e) => e.type === "ut")?.occurred_at)}` : ""}</Button>)}</div>}
    <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3">
      <Label className="min-w-0 space-y-2">In<Input aria-label="In" type="time" className="h-14 min-w-0 w-full text-lg font-mono" value={form.in} onChange={(e) => setForm({ ...form, in: e.target.value })} /></Label>
      <Label className="min-w-0 space-y-2">Ut <span className="font-normal text-muted-foreground">(valfritt)</span><Input aria-label="Ut" type="time" className="h-14 min-w-0 w-full text-lg font-mono" value={form.out} onChange={(e) => setForm({ ...form, out: e.target.value })} /></Label>
      <Label className="col-span-2 min-w-0 space-y-2 sm:col-span-1">Rast (minuter)<Input aria-label="Rast (minuter)" type="number" inputMode="decimal" min="0" step="any" className="h-14 min-w-0 w-full text-lg font-mono" disabled={!form.out} value={form.out ? form.minutes : 0} onChange={(e) => setForm({ ...form, minutes: e.target.value === "" ? 0 : Number(e.target.value) })} /></Label>
    </div>
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" className="min-h-12" disabled={!reasonValid || !workplace || segment.length > 0 || day !== stockholmDay(new Date()) || punchIn.isPending || save.isPending} onClick={() => punchIn.mutate()}>{punchIn.isPending ? "Stämplar in…" : "Stämpla in"}</Button>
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
    <Label className="block min-w-0 space-y-1 text-xs">Arbetsplats<Select value={workplace} onValueChange={setWorkplace}><SelectTrigger aria-label="Arbetsplats" className="h-11 min-w-0 text-sm"><SelectValue placeholder="Välj arbetsplats" /></SelectTrigger><SelectContent>{stores.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select></Label>
    <p className="text-sm" aria-live="polite">Arbetad tid: <span className="font-mono tabular-nums">{durationLabel(data.work.minutes * 60)} → <strong>{form.in && !form.out ? "pågår" : result.ok ? durationLabel(after === null || after === undefined ? localSeconds : after * 60) : "–"}</strong></span>{!form.out && form.in && " · Ingen rast eller efterjustering skapas innan Ut finns"}{form.out && !ready && result.ok && changed && " · räknas för lönen när kontrollen är klar"}</p>
    <Label className="block space-y-2">Orsak <span className="font-normal text-muted-foreground">(obligatoriskt)</span><Textarea aria-label="Orsak" required minLength={3} placeholder="Välj ett förslag eller skriv minst 3 tecken" value={note} onChange={(e) => setNote(e.target.value)} className="min-h-20" /></Label>
    <div className="flex flex-wrap gap-2">{reasons.map((reason) => <Button key={reason} variant={note === reason ? "secondary" : "outline"} className="min-h-12 h-auto whitespace-normal" onClick={() => setNote(reason)}>{reason}</Button>)}</div>
    <div className="space-y-2 border-t border-border pt-4" aria-live="polite">
      {result.ok === false && <p role="alert" className="text-sm text-destructive">{result.error}</p>}
      {preview.error && enabled && <p role="alert" className="break-words text-sm text-destructive">{preview.error.message}</p>}
      {result.ok && !changed && <p className="text-sm text-muted-foreground">Inga tider är ändrade.</p>}
      {reasonValid && result.ok && changed && !ready && !preview.error && <p role="status" className="text-sm text-muted-foreground">Kontrollerar tid och lön…</p>}
      {ready && <><p className="break-words text-sm font-medium">Du sparar: {dateLabel(day)} · {timeline(desired)} · {stores.find((s) => s.id === workplace)?.name ?? "Arbetsplats saknas"}</p>
        {paid.map((c) => <div key={`${c.day}:${c.employee_id}`} className="space-y-1 border-l-4 border-primary bg-muted p-3 text-sm"><p className="font-semibold">Lönen för {c.period} är redan granskad, exporterad eller låst.</p><p>{signedNumber(c.hours_diff ?? 0, 1)} h ≈ {signedNumber(c.amount_diff ?? 0, 2)} kr läggs på nästa lön.</p><p className="text-muted-foreground">När du trycker Spara bekräftar du efterjusteringen. Den tidigare lönen ändras inte.</p>{Object.entries(c.ob_diff ?? {}).some(([, v]) => v !== 0) && <p>OB: {Object.entries(c.ob_diff ?? {}).filter(([, v]) => v !== 0).map(([pct, h]) => `${pct} %: ${signedNumber(h, 2)} h`).join(" · ")}</p>}</div>)}</>}
      <Button className="h-14 w-full text-base" disabled={!reasonValid || !ready || save.isPending || punchIn.isPending} onClick={() => save.mutate()}>{save.isPending ? "Sparar…" : !reasonValid ? "Skriv en orsak" : "Spara"}</Button>
    </div>
  </section>;
}
