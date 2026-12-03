import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Thermometer } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { haccpTime } from "@/lib/haccp";
import { parseTemp } from "@/lib/haccpWeek";

export type DispatchKind = "butiksorder" | "kundorder";

/** Registrerar temperatur vid utlastning för en order. En registrering per order; avvikelser skapas i databasen. */
export async function registerDispatchTemp(kind: DispatchKind, orderId: string, chill: string, frozen: string) {
  const c = parseTemp(chill);
  if (c === null) throw new Error("Ange temperaturen för kylvaror");
  const f = frozen.trim() ? parseTemp(frozen) : null;
  if (frozen.trim() && f === null) throw new Error("Ange en giltig temperatur för frysvaror");
  const { error } = await (supabase as any).rpc("order_dispatch_temp_register", { _kind: kind, _order_id: orderId, _chill: c, _frozen: f });
  if (error) throw error;
}

export function DispatchTempForm({ kind, orderId, onSaved }: { kind: DispatchKind; orderId: string; onSaved: () => void }) {
  const [chill, setChill] = useState("");
  const [frozen, setFrozen] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { await registerDispatchTemp(kind, orderId, chill, frozen); toast.success("Temperaturen vid utlastning är sparad"); setChill(""); setFrozen(""); onSaved(); }
    catch (e: any) { toast.error(e.message || "Kunde inte spara temperaturen"); }
    finally { setBusy(false); }
  };
  return <div className="space-y-3">
    <div className="grid gap-3 sm:grid-cols-2">
      <Label className="space-y-1">Kylvaror °C (högst 4)<Input aria-label="Temperatur kylvaror" className="min-h-11 font-mono" inputMode="decimal" value={chill} onChange={e => setChill(e.target.value)} /></Label>
      <Label className="space-y-1">Frysvaror °C (valfritt, högst −18)<Input aria-label="Temperatur frysvaror" className="min-h-11 font-mono" inputMode="decimal" value={frozen} onChange={e => setFrozen(e.target.value)} /></Label>
    </div>
    <Button variant="outline" className="min-h-11" disabled={busy} onClick={save}>Registrera utlastning</Button>
  </div>;
}

export default function DispatchTempButton({ kind, orderId }: { kind: DispatchKind; orderId: string }) {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const col = kind === "butiksorder" ? "shop_order_id" : "customer_order_id";
  const { data, isLoading } = useQuery({ queryKey: ["order_dispatch_temp", orderId], queryFn: async () => {
    const { data, error } = await (supabase as any).from("order_dispatch_temps").select("chill_temp_c,frozen_temp_c,status,recorded_by_name,recorded_at").eq(col, orderId).maybeSingle();
    if (error) throw error;
    return data as { chill_temp_c: number; frozen_temp_c: number | null; status: string; recorded_by_name: string; recorded_at: string } | null;
  } });
  if (isLoading) return null;
  if (data) return <span className={`inline-flex min-w-0 flex-wrap items-center gap-1 break-words text-sm sm:text-[11px] ${data.status === "avvikelse" ? "text-destructive" : "text-muted-foreground"}`}><Thermometer className="h-3.5 w-3.5 shrink-0" /><span className="font-mono">{data.chill_temp_c} °C{data.frozen_temp_c !== null ? ` / ${data.frozen_temp_c} °C` : ""}</span> {data.recorded_by_name}, {haccpTime(data.recorded_at)}</span>;
  return <>
    <Button variant="outline" size="sm" className="min-h-11 whitespace-normal text-sm sm:min-h-7 sm:text-[11px]" onClick={() => setOpen(true)}><Thermometer className="mr-1 h-3.5 w-3.5 shrink-0" />Temperatur vid utlastning</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>Temperatur vid utlastning</DialogTitle></DialogHeader>
      <DispatchTempForm kind={kind} orderId={orderId} onSaved={() => { setOpen(false); for (const k of ["order_dispatch_temp", "haccp_day", "deviations"]) qc.invalidateQueries({ queryKey: [k] }); }} />
      <DialogFooter />
    </DialogContent></Dialog>
  </>;
}
