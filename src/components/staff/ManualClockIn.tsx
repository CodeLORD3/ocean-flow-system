import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { LogIn, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useEmployees } from "@/hooks/useEmployees";
import { useStores } from "@/hooks/useStores";
import { useCanEditStamps } from "@/components/staff/StampEdit";
import { buildManualRows, defaultBreakMinutes } from "@/lib/manualClockIn";
import { durationLabel } from "@/lib/timeEntries";
import { svenskDatum } from "@/lib/swedishTime";
import { saveStamp } from "@/lib/manualStampRetro";
import { ManualStampRetroPreview, useStampPreview } from "@/components/staff/ManualStampRetroPreview";

const NOTE = "Glömd instämpling – inlagd av chef";
type Prefill = { employee_id?: string; store_id?: string | null; day?: string };

/** Knapp + lista "Schemalagda men inte instämplade". Allt kontrolleras i databasen mot clock_out_helpers. */
export function ManualClockInPanel() {
  const can = useCanEditStamps();
  const [prefill, setPrefill] = useState<Prefill | null>(null);
  const { data: missing = [] } = useQuery({ queryKey: ["scheduled_not_clocked_in"], enabled: can, refetchInterval: 60_000, queryFn: async () => {
    const { data, error } = await supabase.rpc("scheduled_not_clocked_in"); if (error) throw error; return data ?? [];
  } });
  if (!can) return null;
  return <section className="sl-card mb-4 p-3" aria-label="Lägg till stämpling">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="sl-h3">Schemalagda men inte instämplade ({missing.length})</h2>
      <Button variant="outline" className="min-h-11" onClick={() => setPrefill({})}><Plus className="mr-1 h-4 w-4" />Lägg till stämpling</Button>
    </div>
    {missing.length > 0 && <ul className="divide-y divide-border">{missing.map((m) => <li key={m.shift_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
      <div className="min-w-0 break-words text-sm"><p className="font-medium">{m.employee_name}</p>
        <p className="text-muted-foreground">{m.store_name ?? "Butik saknas"} · pass <span className="font-mono tabular-nums">{m.start_time.slice(0, 5)}–{m.end_time.slice(0, 5)}</span></p></div>
      <Button variant="outline" className="min-h-11" onClick={() => setPrefill({ employee_id: m.employee_id, store_id: m.store_id, day: m.date })}><LogIn className="mr-1 h-4 w-4" />Stämpla in</Button>
    </li>)}</ul>}
    {prefill && <ManualClockInDialog prefill={prefill} onClose={() => setPrefill(null)} />}
  </section>;
}

function ManualClockInDialog({ prefill, onClose }: { prefill: Prefill; onClose: () => void }) {
  const qc = useQueryClient();
  const { data: employees = [] } = useEmployees(true);
  const { data: stores = [] } = useStores();
  const [emp, setEmp] = useState(prefill.employee_id ?? "");
  const [store, setStore] = useState(prefill.store_id ?? "");
  const [day, setDay] = useState(prefill.day ?? svenskDatum());
  const [inT, setInT] = useState("");
  const [outT, setOutT] = useState("");
  const [brk, setBrk] = useState("0");
  const [note, setNote] = useState(NOTE);
  const { data: shift } = useQuery({ queryKey: ["manual_ci_shift", emp, day], enabled: Boolean(emp && day), queryFn: async () => {
    const { data } = await supabase.from("shifts").select("store_id, start_time, end_time, break_minutes").eq("employee_id", emp).eq("date", day).not("published_at", "is", null).order("start_time").limit(1);
    return data?.[0] ?? null;
  } });
  useEffect(() => {
    if (!shift) return;
    if (shift.store_id) setStore(shift.store_id);
    const i = shift.start_time.slice(0, 5); const o = shift.end_time.slice(0, 5);
    setInT(i);
    const isToday = day === svenskDatum();
    const nowHHMM = new Date().toLocaleTimeString("sv-SE", { timeZone: "Europe/Stockholm", hour: "2-digit", minute: "2-digit" });
    const out = isToday && o > nowHHMM ? "" : o;
    setOutT(out); setBrk(String(defaultBreakMinutes(i, out)));
  }, [shift, day]);
  const built = buildManualRows(day, inT, outT, Number(brk.replace(",", ".")) || 0);
  const first = built.ok ? built.rows[0].occurred_at : null;
  const last = built.ok ? built.rows[built.rows.length - 1].occurred_at : null;
  const { data: overlap = 0 } = useQuery({ queryKey: ["manual_ci_overlap", emp, first, last], enabled: Boolean(emp && first), queryFn: async () => {
    if (!first) return 0;
    const { data } = await supabase.rpc("manual_clock_overlap", { _employee_id: emp, _from: first, _to: built.ok && built.rows.length > 1 ? last : null });
    return data ?? 0;
  } });
  const payload = { employee_id: emp, store_id: store, rows: built.ok ? built.rows : [] };
  const retro = useStampPreview("clock_in", payload, note, Boolean(emp && store && built.ok));
  const save = useMutation({
    mutationFn: async () => {
      if (!emp || !store) throw new Error("Välj person och butik.");
      if (!built.ok) throw new Error(built.error);
      if (!retro.ready) throw new Error("Förhandsgranska och bekräfta efterjusteringen.");
      await saveStamp("clock_in", payload, note.trim() || NOTE, retro.data?.token);
    },
    onSuccess: () => { toast.success("Stämplingen är inlagd"); qc.invalidateQueries(); onClose(); },
    onError: (e: any) => toast.error(e.message || "Stämplingen kunde inte sparas"),
  });
  return <Dialog open onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="max-md:h-[100vh] supports-[height:100dvh]:max-md:h-[100dvh] max-md:max-w-none max-md:rounded-none max-md:overflow-y-auto">
      <DialogHeader><DialogTitle>Lägg till stämpling</DialogTitle></DialogHeader>
      <Label className="block space-y-1">Person<Select value={emp} onValueChange={setEmp}><SelectTrigger aria-label="Person" className="min-h-11"><SelectValue placeholder="Välj person" /></SelectTrigger>
        <SelectContent>{employees.filter((e: any) => e.is_active !== false).map((e: any) => <SelectItem key={e.id} value={e.id}>{e.first_name} {e.last_name}</SelectItem>)}</SelectContent></Select></Label>
      <Label className="block space-y-1">Butik<Select value={store} onValueChange={setStore}><SelectTrigger aria-label="Butik" className="min-h-11"><SelectValue placeholder="Välj butik" /></SelectTrigger>
        <SelectContent>{stores.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select></Label>
      <Label className="block space-y-1">Datum<Input aria-label="Datum" type="date" className="min-h-11" value={day} onChange={(e) => setDay(e.target.value)} /></Label>
      {shift ? <p className="text-sm text-muted-foreground">Schemalagt pass <span className="font-mono">{shift.start_time.slice(0, 5)}–{shift.end_time.slice(0, 5)}</span></p> : emp && <p className="text-sm text-muted-foreground">Inget publicerat pass den dagen.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Label className="space-y-1">Instämpling<Input aria-label="Instämpling" type="time" className="min-h-11" value={inT} onChange={(e) => { setInT(e.target.value); setBrk(String(defaultBreakMinutes(e.target.value, outT))); }} /></Label>
        <Label className="space-y-1">Utstämpling (valfri)<Input aria-label="Utstämpling" type="time" className="min-h-11" value={outT} onChange={(e) => { setOutT(e.target.value); setBrk(String(defaultBreakMinutes(inT, e.target.value))); }} /></Label>
      </div>
      <Label className="block space-y-1">Rast (minuter)<Input aria-label="Rast i minuter" inputMode="numeric" className="min-h-11 font-mono" value={brk} disabled={!outT} onChange={(e) => setBrk(e.target.value)} /></Label>
      <p className="text-sm">{!built.ok ? <span className="text-destructive">{built.error}</span> : built.workSeconds == null ? "Personen står kvar som instämplad och stämplar ut själv." : <>Arbetad tid: <strong className="font-mono tabular-nums">{durationLabel(built.workSeconds)}</strong></>}</p>
      {overlap > 0 && <p className="text-sm text-destructive">Varning: personen har redan {overlap} stämpling(ar) under den här tiden.</p>}
      <Label className="block space-y-1">Anteckning<Textarea aria-label="Anteckning" value={note} onChange={(e) => setNote(e.target.value)} /></Label>
      <ManualStampRetroPreview preview={retro.data} loading={retro.isFetching} error={retro.error} confirmed={retro.confirmed} onConfirm={retro.confirm} />
      <DialogFooter><Button className="min-h-11 w-full sm:w-auto" disabled={save.isPending || !retro.ready} onClick={() => save.mutate()}>Spara stämpling</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
