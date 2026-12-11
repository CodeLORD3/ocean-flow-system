import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { iceTestOverdue } from "@/lib/haccpWeek";
import { parseHaccpTemperature, temperatureText, type TemperatureSign } from "@/lib/haccpTemperature";
import { ICE_TOLERANCE_C, iceTestApproved, isLateEntry } from "@/lib/haccpLateEntry";
import { TemperatureField } from "./TemperatureField";

type Thermo = { id: string; name: string; placement: string | null; tests: { tested_on: string; reading_c: number; approved: boolean; action: string | null; measured_by_name: string; created_at: string }[] };
const db = supabase as any;

export default function HaccpThermometers({ storeId, today, staffName }: { storeId: string; today: string; staffName: string }) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [placement, setPlacement] = useState("");
  const [active, setActive] = useState<string | null>(null);
  const [testDay, setTestDay] = useState(today);
  const [reading, setReading] = useState("");
  const [sign, setSign] = useState<TemperatureSign>(1);
  const [action, setAction] = useState("");
  const [by, setBy] = useState(staffName);
  const [busy, setBusy] = useState(false);
  const q = useQuery({ queryKey: ["haccp_thermometers", storeId], queryFn: async () => {
    const { data, error } = await db.from("instruments").select("id,name,placement,instrument_ice_tests(tested_on,reading_c,approved,action,measured_by_name,created_at)").eq("store_id", storeId).eq("active", true).eq("instrument_type", "termometer").order("name");
    if (error) throw error;
    return (data ?? []).map((t: any) => ({ ...t, tests: [...(t.instrument_ice_tests ?? [])].sort((a: any, b: any) => b.tested_on.localeCompare(a.tested_on)) })) as Thermo[];
  } });
  const refresh = () => qc.invalidateQueries({ queryKey: ["haccp_thermometers", storeId] });
  const add = async () => {
    if (!name.trim()) return toast.error("Ange namn eller nummer");
    setBusy(true);
    const { error } = await db.rpc("haccp_instrument_create", { _name: name.trim(), _placement: placement.trim() || null, _store_id: storeId });
    setBusy(false);
    if (error) return toast.error(error.message);
    setName(""); setPlacement(""); toast.success("Termometern är upplagd"); refresh();
  };
  const saveTest = async (id: string) => {
    const p = parseHaccpTemperature(reading, sign, null);
    if (p.ok === false) return toast.error("Ange avläst värde i isvatten");
    const r = p.value; const approved = iceTestApproved(r);
    if (!approved && !action.trim()) return toast.error("Testet är inte godkänt. Ange åtgärd.");
    if (testDay > today) return toast.error("Testdatum får inte ligga i framtiden");
    if (!by.trim()) return toast.error("Ange vem som mätte");
    setBusy(true);
    const { error } = await db.from("instrument_ice_tests").insert({ instrument_id: id, tested_on: testDay, reading_c: r, approved, action: action.trim() || null, measured_by_name: by.trim() });
    setBusy(false);
    if (error) return toast.error(error.message);
    setActive(null); setReading(""); setSign(1); setAction(""); toast.success("Isvattentestet är sparat"); refresh();
  };
  return <section aria-label="Termometrar och isvattentest" className="space-y-4 border-t border-border pt-6 min-w-0">
    <h2 className="font-heading text-lg">Termometrar och isvattentest</h2>
    <p className="text-sm">Testa varje termometer i isvatten minst en gång i månaden. Systemet avgör: godkänt om avläst värde avviker högst {temperatureText(ICE_TOLERANCE_C)} °C från 0 °C, annars krävs åtgärd.</p>
    {q.isLoading && <p>Hämtar termometrar…</p>}
    {q.isError && <p role="alert">Kunde inte hämta termometrarna</p>}
    {q.data?.length === 0 && <p className="text-sm text-muted-foreground">Inga termometrar är upplagda.</p>}
    <div className="divide-y divide-border border-y border-border">{q.data?.map(t => { const last = t.tests[0]; const overdue = iceTestOverdue(last?.tested_on ?? null, today); return <div key={t.id} className="py-3 space-y-2 break-words">
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{t.name}{t.placement && <span className="font-normal text-muted-foreground"> · {t.placement}</span>}</p><Badge variant={overdue ? "destructive" : "outline"}>{overdue ? "Förfallen" : "Aktuell"}</Badge></div>
      <p className="text-sm">{last ? <>Senaste test <span className="font-mono">{last.tested_on}</span>: <span className="font-mono">{last.reading_c} °C</span> · {last.approved ? "Godkänd" : "Inte godkänd"} · {last.measured_by_name}{last.action && ` · Åtgärd: ${last.action}`}{isLateEntry(last.tested_on, last.created_at) && <> · <Badge variant="outline">Efterregistrerad {new Date(last.created_at).toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm" })}</Badge></>}</> : "Inget isvattentest registrerat."}</p>
      {active === t.id ? <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Label className="space-y-1">Datum<Input aria-label="Testdatum" className="min-h-11" type="date" max={today} value={testDay} onChange={e => setTestDay(e.target.value)} /></Label>
          <div className="space-y-1"><Label>Avläst i isvatten °C</Label><TemperatureField label="Avläst värde" value={reading} sign={sign} onChange={setReading} onSignChange={setSign} disabled={busy} /></div>
        </div>
        {(() => { const p = parseHaccpTemperature(reading, sign, null); return p.ok ? <p role="status" className={`text-sm font-medium ${iceTestApproved(p.value) ? "text-success" : "text-destructive"}`}>{iceTestApproved(p.value) ? "Godkänt" : "Inte godkänt. Åtgärd krävs."}</p> : null; })()}
        {testDay < today && <p className="text-sm"><Badge variant="outline">Efterregistrerad</Badge> Testet förs in efter testdagen och märks som efterregistrerat.</p>}
        <Label className="block space-y-1">Åtgärd<Input aria-label="Åtgärd" className="min-h-11" value={action} onChange={e => setAction(e.target.value)} /></Label>
        <Label className="block space-y-1">Mätt av<Input aria-label="Mätt av" className="min-h-11" value={by} onChange={e => setBy(e.target.value)} /></Label>
        <div className="flex flex-wrap gap-2"><Button className="min-h-11" disabled={busy} onClick={() => saveTest(t.id)}>Spara isvattentest</Button><Button variant="ghost" className="min-h-11" onClick={() => setActive(null)}>Avbryt</Button></div>
      </div> : <Button variant="outline" className="min-h-11" onClick={() => { setActive(t.id); setTestDay(today); }}>Registrera isvattentest</Button>}
    </div>; })}</div>
    <div className="space-y-2"><h3 className="font-medium">Lägg upp termometer</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <Label className="space-y-1">Namn eller nummer<Input aria-label="Termometerns namn" className="min-h-11" value={name} onChange={e => setName(e.target.value)} /></Label>
        <Label className="space-y-1">Placering<Input aria-label="Placering" className="min-h-11" value={placement} onChange={e => setPlacement(e.target.value)} /></Label>
      </div>
      <Button variant="outline" className="min-h-11" disabled={busy} onClick={add}>Lägg upp termometer</Button>
    </div>
  </section>;
}
