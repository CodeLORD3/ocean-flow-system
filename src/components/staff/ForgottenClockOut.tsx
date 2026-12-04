import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { buildClockOutRows, defaultBreak, defaultOutTime, stockholmDay, toLocalInput } from "@/lib/forgottenClockOut";
import { svenskDatum, svenskTid } from "@/lib/swedishTime";

type Row = { employee_id: string; employee_name: string; store_id: string | null; store_name: string | null; legal_entity_id: string | null; work_site_id: string | null;
  in_entry_id: string; in_at: string; open_break_start: string | null; shift_start: string | null; shift_end: string | null; arbetsdag: string };

const NOTE = "Utstämplad av chef – glömd utstämpling";

/** Instämplade just nu och glömda utstämplingar. Syns bara för den som får stämpla ut åt andra (samma regel som manuell efterregistrering). */
export function ForgottenClockOutList() {
  const q = useQuery({
    queryKey: ["open_clock_ins"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("open_clock_ins");
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });
  const [active, setActive] = useState<Row | null>(null);
  const rows = q.data ?? [];
  if (!rows.length) return null;
  const today = stockholmDay(new Date());
  const now = rows.filter((r) => stockholmDay(r.in_at) === today);
  const old = rows.filter((r) => stockholmDay(r.in_at) !== today);
  const list = (items: Row[], past: boolean) => <ul className="divide-y divide-border">{items.map((r) => <li key={r.employee_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
    <div className="min-w-0 break-words text-sm">
      <p className="font-medium">{r.employee_name}</p>
      <p className="text-muted-foreground">{r.store_name ?? "Butik saknas"} · instämplad {past ? `${svenskDatum(r.in_at)} ` : ""}<span className="font-mono tabular-nums">{svenskTid(r.in_at)}</span>{r.open_break_start ? " · på rast" : ""}</p>
    </div>
    <Button variant="outline" className="min-h-11" onClick={() => setActive(r)}><LogOut className="mr-1 h-4 w-4" />Stämpla ut</Button>
  </li>)}</ul>;
  return <section className="sl-card mb-4 p-3" aria-label="Instämplade">
    {now.length > 0 && <><h2 className="sl-h3">Instämplade just nu ({now.length})</h2>{list(now, false)}</>}
    {old.length > 0 && <><h2 className="sl-h3 mt-2 text-destructive">Glömt att stämpla ut ({old.length})</h2>{list(old, true)}</>}
    {active && <ClockOutDialog row={active} onClose={() => setActive(null)} />}
  </section>;
}

function ClockOutDialog({ row, onClose }: { row: Row; onClose: () => void }) {
  const qc = useQueryClient();
  const [out, setOut] = useState(() => defaultOutTime(row.in_at, row.shift_end));
  const init = defaultBreak(row.in_at, out);
  const [minutes, setMinutes] = useState(String(init.minutes));
  const [breakStart, setBreakStart] = useState(init.start);
  const [breakEnd, setBreakEnd] = useState(() => row.open_break_start ? toLocalInput(new Date(Math.min(new Date(row.open_break_start).getTime() + 30 * 60_000, Date.now()))) : "");
  const [note, setNote] = useState(NOTE);
  const save = useMutation({
    mutationFn: async () => {
      const m = Number(minutes.replace(",", "."));
      if (!Number.isFinite(m) || m < 0) throw new Error("Ange rasten i minuter, 0 eller mer.");
      const punches = buildClockOutRows({ inAt: row.in_at, openBreakStart: row.open_break_start, outLocal: out, breakMinutes: Math.round(m), breakStartLocal: breakStart, breakEndLocal: breakEnd });
      const { data: auth } = await supabase.auth.getUser();
      for (const p of punches) {
        const { error } = await supabase.from("time_entries").insert({ employee_id: row.employee_id, store_id: row.store_id, legal_entity_id: row.legal_entity_id, work_site_id: row.work_site_id,
          type: p.type, occurred_at: p.occurred_at, source: "manual", created_by: auth.user?.id ?? null, note: note.trim() || NOTE });
        if (error) throw error;
      }
    },
    onSuccess: () => { toast.success(`${row.employee_name} är utstämplad`); qc.invalidateQueries(); onClose(); },
    onError: (e: any) => toast.error(e.message || "Utstämplingen kunde inte sparas"),
  });
  return <Dialog open onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="max-md:h-[100dvh] max-md:max-w-none max-md:rounded-none max-md:overflow-y-auto">
      <DialogHeader><DialogTitle>Stämpla ut {row.employee_name}</DialogTitle></DialogHeader>
      <p className="text-sm">Instämplad {svenskDatum(row.in_at)} <span className="font-mono">{svenskTid(row.in_at)}</span>{row.shift_start ? ` · pass ${row.shift_start.slice(0, 5)}–${row.shift_end?.slice(0, 5)}` : " · inget schemalagt pass"}</p>
      <Label className="block space-y-1">Utstämplingstid<Input aria-label="Utstämplingstid" type="datetime-local" className="min-h-11" value={out} min={toLocalInput(row.in_at)}
        onChange={(e) => { setOut(e.target.value); if (!row.open_break_start) { const b = defaultBreak(row.in_at, e.target.value); setMinutes(String(b.minutes)); setBreakStart(b.start); } }} /></Label>
      {row.open_break_start ? <Label className="block space-y-1">Rasten började {svenskTid(row.open_break_start)} – rasten slutade<Input aria-label="Rastens slut" type="datetime-local" className="min-h-11" value={breakEnd} onChange={(e) => setBreakEnd(e.target.value)} /></Label>
        : <div className="grid gap-3 sm:grid-cols-2">
          <Label className="space-y-1">Rast (minuter)<Input aria-label="Rast i minuter" inputMode="numeric" className="min-h-11 font-mono" value={minutes} onChange={(e) => setMinutes(e.target.value)} /></Label>
          <Label className="space-y-1">Rasten började<Input aria-label="Rastens start" type="datetime-local" className="min-h-11" value={breakStart} disabled={minutes.trim() === "0"} onChange={(e) => setBreakStart(e.target.value)} /></Label>
        </div>}
      <Label className="block space-y-1">Anteckning<Textarea aria-label="Anteckning" value={note} onChange={(e) => setNote(e.target.value)} /></Label>
      <DialogFooter><Button className="min-h-11 w-full sm:w-auto" disabled={save.isPending} onClick={() => save.mutate()}>Stämpla ut</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
