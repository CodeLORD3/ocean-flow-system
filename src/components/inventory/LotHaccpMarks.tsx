import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { GEAR_CATEGORIES, productionMethodOf } from "@/lib/foodLabelLot";
import { receivingTempLate } from "@/lib/receivingTemp";
import { stockholmTime } from "@/lib/haccpExport";

const COLS = "id, lot_number, is_test, test_reason, test_marked_at, receiving_temp_c, receiving_temp_measured_at, receiving_temp_source, receiving_temp_recorded_at, production_method, catch_area, fishing_gear, fishing_gear_code";

/**
 * Partiets HACCP-markeringar: testregistrering (ändras bara av ägare eller plattformsadministratör),
 * mottagningstemperatur med efterregistrering, och komplettering av tomma ursprungsuppgifter från följesedeln.
 * Befintliga uppgifter skrivs aldrig över härifrån.
 */
export default function LotHaccpMarks({ lotId, allowComplete = true }: { lotId: string; allowComplete?: boolean }) {
  const qc = useQueryClient();
  const lotQ = useQuery({
    queryKey: ["lot_haccp_marks", lotId],
    queryFn: async () => {
      const { data, error } = await supabase.from("lots").select(COLS).eq("id", lotId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const canMarkQ = useQuery({
    queryKey: ["can_mark_test"],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return false;
      const { data, error } = await supabase.rpc("can_mark_test", { _user_id: auth.user.id });
      if (error) return false;
      return !!data;
    },
  });
  const [markOpen, setMarkOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [metod, setMetod] = useState("");
  const [omrade, setOmrade] = useState("");
  const [redskap, setRedskap] = useState("");
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["lot_haccp_marks", lotId] });
    qc.invalidateQueries({ queryKey: ["lot_page", lotId] });
    qc.invalidateQueries({ queryKey: ["etikett-parti", lotId] });
  };
  const mark = useMutation({
    mutationFn: async (isTest: boolean) => {
      const { error } = await supabase.rpc("set_test_mark", { _kind: "parti", _id: lotId, _is_test: isTest, _reason: reason.trim() });
      if (error) throw error;
    },
    onSuccess: () => { setMarkOpen(false); setReason(""); refresh(); toast.success("Markeringen är sparad"); },
    onError: (e: any) => toast.error(e.message || "Markeringen kunde inte sparas"),
  });
  const lot = lotQ.data;
  const complete = useMutation({
    mutationFn: async () => {
      if (!lot) return;
      const patch: { production_method?: string; catch_area?: string; fishing_gear?: string } = {};
      if (!lot.production_method?.trim() && metod) patch.production_method = metod;
      if (!lot.catch_area?.trim() && omrade.trim()) patch.catch_area = omrade.trim();
      if (!lot.fishing_gear?.trim() && !lot.fishing_gear_code?.trim() && redskap) patch.fishing_gear = redskap;
      if (!Object.keys(patch).length) throw new Error("Fyll i minst en uppgift från följesedeln");
      const { error } = await supabase.from("lots").update(patch).eq("id", lotId);
      if (error) throw error;
    },
    onSuccess: () => { setMetod(""); setOmrade(""); setRedskap(""); refresh(); toast.success("Partiet är kompletterat"); },
    onError: (e: any) => toast.error(e.message || "Partiet kunde inte kompletteras"),
  });
  if (lotQ.isLoading) return <p className="text-sm text-muted-foreground">Hämtar partiets HACCP-uppgifter…</p>;
  if (lotQ.isError || !lot) return null;
  const late = lot.receiving_temp_c != null && receivingTempLate(lot.receiving_temp_measured_at, lot.receiving_temp_recorded_at);
  const currentMetod = productionMethodOf(lot.production_method) ?? productionMethodOf(metod);
  const missMetod = !lot.production_method?.trim();
  const missArea = !lot.catch_area?.trim();
  const missGear = currentMetod !== "Odlad" && !lot.fishing_gear?.trim() && !lot.fishing_gear_code?.trim();
  const showComplete = allowComplete && (missMetod || missArea || missGear);
  return <div className="space-y-2 text-sm">
    {lot.is_test && <div className="rounded-md border border-warning bg-warning/10 p-2">
      <p className="font-medium">Testregistrering</p>
      <p className="break-words">{lot.test_reason}</p>
      {lot.test_marked_at && <p className="font-mono text-xs">Markerad {stockholmTime(lot.test_marked_at)}</p>}
    </div>}
    {lot.receiving_temp_c != null && <p className="break-words">
      Mottagningstemperatur <span className="font-mono tabular-nums">{String(lot.receiving_temp_c).replace(".", ",")} °C</span>
      {" · "}mättid {lot.receiving_temp_measured_at ? <span className="font-mono">{stockholmTime(lot.receiving_temp_measured_at)}</span> : "okänd"}
      {" · "}källa {lot.receiving_temp_source || "okänd"}
      {lot.receiving_temp_recorded_at && <> · registrerad <span className="font-mono">{stockholmTime(lot.receiving_temp_recorded_at)}</span></>}
      {late && <> <span className="rounded border border-border bg-muted px-1.5 py-0.5 font-medium">Efterregistrerad</span></>}
    </p>}
    {canMarkQ.data && <Button variant="outline" className="min-h-11" onClick={() => { setReason(""); setMarkOpen(true); }}>{lot.is_test ? "Ta bort testmarkering" : "Markera som test"}</Button>}
    {showComplete && <div className="space-y-2 rounded-md border border-border p-3">
      <p className="font-medium">Komplettera partiet från följesedeln</p>
      <p className="text-muted-foreground">Bara tomma uppgifter kan fyllas i här. Etiketter för fisk och skaldjur hämtar dem från partiet.</p>
      {missMetod && <Label className="block space-y-1">Produktionsmetod
        <select aria-label="Produktionsmetod" className="min-h-11 w-full rounded-md border border-input bg-background px-2" value={metod} onChange={e => setMetod(e.target.value)}>
          <option value="">Välj</option><option value="Fångad">Fångad</option><option value="Odlad">Odlad</option>
        </select></Label>}
      {missArea && <Label className="block space-y-1">{currentMetod === "Odlad" ? "Odlingsland" : "Fångstområde"}
        <Input aria-label="Fångstområde eller odlingsland" className="min-h-11" value={omrade} onChange={e => setOmrade(e.target.value)} placeholder="Som på följesedeln" /></Label>}
      {missGear && <Label className="block space-y-1">Redskap
        <select aria-label="Redskap" className="min-h-11 w-full rounded-md border border-input bg-background px-2" value={redskap} onChange={e => setRedskap(e.target.value)}>
          <option value="">Välj</option>{GEAR_CATEGORIES.map(g => <option key={g} value={g}>{g}</option>)}
        </select></Label>}
      <Button className="min-h-11" disabled={complete.isPending} onClick={() => complete.mutate()}>Spara på partiet</Button>
    </div>}
    <Dialog open={markOpen} onOpenChange={setMarkOpen}><DialogContent><DialogHeader><DialogTitle>{lot.is_test ? "Ta bort testmarkering" : "Markera partiet som test"}</DialogTitle></DialogHeader>
      <p className="text-sm">Posten tas inte bort. Den visas kvar överallt, märkt Testregistrering.</p>
      <Label className="space-y-2">Orsak<Textarea aria-label="Orsak" value={reason} onChange={e => setReason(e.target.value)} /></Label>
      <DialogFooter><Button className="min-h-11" disabled={!reason.trim() || mark.isPending} onClick={() => mark.mutate(!lot.is_test)}>Spara</Button></DialogFooter>
    </DialogContent></Dialog>
  </div>;
}
