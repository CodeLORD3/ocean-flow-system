import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { TimeEntry } from "@/hooks/useClock";
import { effectiveEntries, durationLabel, TYPE_LABEL } from "@/lib/timeEntries";
import { previewCorrection } from "@/lib/stampCorrection";
import { toLocalInput, fromLocalInput, stockholmDay } from "@/lib/forgottenClockOut";
import { svenskTid } from "@/lib/swedishTime";
import { saveStamp } from "@/lib/manualStampRetro";
import { ManualStampRetroPreview, useStampPreview } from "@/components/staff/ManualStampRetroPreview";

/** Kontrolleras i databasen (clock_out_helpers); knappen döljs för alla andra. */
export function useCanEditStamps() {
  return useQuery({ queryKey: ["can_forgotten_clock_out"], queryFn: async () => {
    const { data } = await supabase.rpc("can_forgotten_clock_out"); return Boolean(data);
  }, staleTime: 300_000 }).data === true;
}

/** "Ändra" för en persons stämplingar en dag. Hämtar dagens rader själv. */
export function StampEditButton({ employeeId, employeeName, day }: { employeeId: string; employeeName: string; day: string }) {
  const can = useCanEditStamps();
  const [open, setOpen] = useState(false);
  if (!can) return null;
  return <>
    <button type="button" className="sl-btn min-h-11" onClick={() => setOpen(true)}><Pencil className="h-3.5 w-3.5" /> Ändra</button>
    {open && <StampEditDialog employeeId={employeeId} employeeName={employeeName} day={day} onClose={() => setOpen(false)} />}
  </>;
}

function StampEditDialog({ employeeId, employeeName, day, onClose }: { employeeId: string; employeeName: string; day: string; onClose: () => void }) {
  const qc = useQueryClient();
  const { data: rows = [] } = useQuery({ queryKey: ["stamp_edit_day", employeeId, day], queryFn: async () => {
    const start = new Date(`${day}T00:00:00`); start.setHours(start.getHours() - 14);
    const end = new Date(`${day}T23:59:59`); end.setHours(end.getHours() + 14);
    const { data, error } = await supabase.from("time_entries").select("*").eq("employee_id", employeeId)
      .gte("occurred_at", start.toISOString()).lte("occurred_at", end.toISOString()).order("occurred_at");
    if (error) throw error;
    return (data ?? []) as unknown as TimeEntry[];
  } });
  const dayRows = useMemo(() => {
    const eff = new Set(effectiveEntries(rows).map((e) => e.id));
    return rows.filter((e) => stockholmDay(e.occurred_at) === day && eff.has(e.id));
  }, [rows, day]);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [note, setNote] = useState("Ändrad av chef");
  const changes = useMemo(() => {
    const out: Record<string, string> = {};
    for (const e of dayRows) { const v = vals[e.id]; if (v && v !== toLocalInput(e.occurred_at)) out[e.id] = fromLocalInput(v); }
    return out;
  }, [vals, dayRows]);
  const before = previewCorrection(dayRows, {});
  const after = previewCorrection(dayRows, changes);
  const payload = { changes: Object.entries(changes).map(([entry_id, occurred_at]) => ({ entry_id, occurred_at })) };
  const retro = useStampPreview("correct", payload, note, after.ok && payload.changes.length > 0);
  const save = useMutation({
    mutationFn: async () => {
      if (!after.ok) throw new Error(after.error);
      const list = Object.entries(changes).map(([entry_id, occurred_at]) => ({ entry_id, occurred_at }));
      if (!list.length) throw new Error("Inga tider är ändrade.");
      if (!retro.ready) throw new Error("Förhandsgranska och bekräfta efterjusteringen.");
      await saveStamp("correct", { changes: list }, note.trim() || "Ändrad av chef", retro.data?.token);
    },
    onSuccess: () => { toast.success("Stämplingen är ändrad"); qc.invalidateQueries(); onClose(); },
    onError: (e: any) => toast.error(e.message || "Ändringen kunde inte sparas"),
  });
  return <Dialog open onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="max-md:h-[100vh] supports-[height:100dvh]:max-md:h-[100dvh] max-md:max-w-none max-md:rounded-none max-md:overflow-y-auto">
      <DialogHeader><DialogTitle>Ändra stämplingar – {employeeName}, {day}</DialogTitle></DialogHeader>
      {dayRows.length === 0 && <p className="text-sm">Inga stämplingar den dagen.</p>}
      {dayRows.map((e) => <Label key={e.id} className="block space-y-1">
        {TYPE_LABEL[e.type]} <span className="font-mono text-muted-foreground">(nu {svenskTid(e.occurred_at)})</span>
        <Input aria-label={TYPE_LABEL[e.type]} type="datetime-local" className="min-h-11" value={vals[e.id] ?? toLocalInput(e.occurred_at)} onChange={(ev) => setVals((p) => ({ ...p, [e.id]: ev.target.value }))} />
      </Label>)}
      <p className="text-sm">Arbetad tid: <span className="font-mono tabular-nums">{before.ok ? durationLabel(before.workSeconds) : "–"}</span> → <strong className="font-mono tabular-nums">{after.ok ? durationLabel(after.workSeconds) : "–"}</strong></p>
      {!after.ok && <p className="text-sm text-destructive">{after.error}</p>}
      <Label className="block space-y-1">Anteckning<Textarea aria-label="Anteckning" value={note} onChange={(e) => setNote(e.target.value)} /></Label>
      <ManualStampRetroPreview preview={retro.data} loading={retro.isFetching} error={retro.error} confirmed={retro.confirmed} onConfirm={retro.confirm} />
      <DialogFooter><Button className="min-h-11 w-full sm:w-auto" disabled={save.isPending || !retro.ready} onClick={() => save.mutate()}>Spara ändring</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
