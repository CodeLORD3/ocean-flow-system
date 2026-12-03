import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useStaff } from "@/hooks/useStaff";
import { parseTemp } from "@/lib/haccpWeek";

const NONE = "ingen";
export default function HaccpRoleSettings({ storeId }: { storeId: string }) {
  const qc = useQueryClient();
  const { data: staff = [] } = useStaff();
  const q = useQuery({ queryKey: ["haccp_role_settings", storeId], queryFn: async () => {
    const { data, error } = await (supabase as any).from("stores").select("haccp_responsible_staff_id,haccp_deputy_staff_id,haccp_brine_ph_min,haccp_brine_ph_max").eq("id", storeId).single();
    if (error) throw error;
    return data;
  } });
  const [resp, setResp] = useState(NONE);
  const [dep, setDep] = useState(NONE);
  const [phMin, setPhMin] = useState("");
  const [phMax, setPhMax] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (q.data) { setResp(q.data.haccp_responsible_staff_id ?? NONE); setDep(q.data.haccp_deputy_staff_id ?? NONE); setPhMin(q.data.haccp_brine_ph_min?.toString() ?? ""); setPhMax(q.data.haccp_brine_ph_max?.toString() ?? ""); } }, [q.data]);
  const save = async () => {
    const mn = phMin.trim() ? parseTemp(phMin) : null, mx = phMax.trim() ? parseTemp(phMax) : null;
    if ((phMin.trim() && mn === null) || (phMax.trim() && mx === null)) return toast.error("Ange giltiga pH-värden");
    setBusy(true);
    const { error } = await (supabase as any).rpc("haccp_store_roles_set", { _store_id: storeId, _responsible: resp === NONE ? null : resp, _deputy: dep === NONE ? null : dep, _ph_min: mn, _ph_max: mx });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Inställningarna är sparade");
    for (const k of ["haccp_role_settings", "haccp_week"]) qc.invalidateQueries({ queryKey: [k] });
  };
  const people = staff.map((s: any) => ({ id: s.id, name: `${s.first_name ?? ""} ${s.last_name ?? ""}`.trim() })).filter(p => p.name);
  const picker = (label: string, value: string, set: (v: string) => void) => <Label className="block space-y-1">{label}
    <Select value={value} onValueChange={set}><SelectTrigger aria-label={label} className="min-h-11"><SelectValue /></SelectTrigger>
      <SelectContent><SelectItem value={NONE}>Ingen vald</SelectItem>{people.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></Label>;
  return <section className="space-y-4 border-t border-border pt-6">
    <h2 className="font-heading text-lg">HACCP-ansvar och lag</h2>
    {picker("HACCP-ansvarig", resp, setResp)}
    {picker("Ersättare", dep, setDep)}
    <p className="text-sm">Gräns för lagens pH. Lämna tomt så sparas pH utan avvikelse.</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <Label className="space-y-1">Lägsta pH<Input aria-label="Lägsta pH" className="min-h-11 font-mono" inputMode="decimal" value={phMin} onChange={e => setPhMin(e.target.value)} /></Label>
      <Label className="space-y-1">Högsta pH<Input aria-label="Högsta pH" className="min-h-11 font-mono" inputMode="decimal" value={phMax} onChange={e => setPhMax(e.target.value)} /></Label>
    </div>
    <Button variant="outline" className="min-h-11" disabled={busy || q.isLoading} onClick={save}>Spara ansvar och lag</Button>
  </section>;
}
