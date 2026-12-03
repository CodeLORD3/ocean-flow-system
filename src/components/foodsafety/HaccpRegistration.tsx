import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useRegisterMeasurement } from "@/hooks/useFoodSafety";
import { useRegisterChilling } from "@/hooks/useRegisterChilling";
import { useRegisterCooking } from "@/hooks/useRegisterCooking";
import { haccpStockholmIso } from "@/lib/haccp";
import { parseTemp } from "@/lib/haccpWeek";
import { DispatchTempForm } from "./DispatchTempButton";
import { nowLocalInput, RECEIVING_TEMP_SOURCES } from "@/lib/receivingTemp";

export function HaccpRegistration({ section, row, onSaved }: { section: string; row: Record<string, any>; onSaved: () => void }) {
  const [value, setValue] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [startTemp, setStartTemp] = useState("");
  const [comment, setComment] = useState("");
  const [brineTemp, setBrineTemp] = useState("");
  const [brinePh, setBrinePh] = useState("");
  const [busy, setBusy] = useState(false);
  const [measuredAt, setMeasuredAt] = useState(nowLocalInput());
  const [source, setSource] = useState<string>(RECEIVING_TEMP_SOURCES[0]);
  const measurement = useRegisterMeasurement();
  const chilling = useRegisterChilling();
  const cooking = useRegisterCooking();
  const qc = useQueryClient();
  const numeric = (v: string) => Number(v.replace(",", "."));
  const save = async (bool?: boolean) => {
    setBusy(true);
    try {
      if (row.control_point_id) {
        if (bool === undefined && (!value.trim() || !Number.isFinite(numeric(value)))) throw new Error("Ange ett giltigt mätvärde");
        await measurement.mutateAsync({ controlPointId: row.control_point_id, ...(bool !== undefined ? { valueBool: bool } : { valueNumeric: numeric(value) }), comment });
      } else if (section === "mottagning") {
        if (!value.trim() || !Number.isFinite(numeric(value))) throw new Error("Ange mottagningstemperaturen");
        if (!measuredAt || !source) throw new Error("Ange mättid och källa");
        const { error } = await supabase.from("lots").update({ receiving_temp_c: numeric(value), receiving_temp_measured_at: haccpStockholmIso(measuredAt), receiving_temp_source: source }).eq("id", row.lot_id);
        if (error) throw error;
      } else {
        if (!start || !end || !value.trim() || !Number.isFinite(numeric(value))) throw new Error("Ange start, slut och temperatur");
        if (section === "kokning") {
          const bt = parseTemp(brineTemp), bp = parseTemp(brinePh);
          if (brineTemp.trim() && bt === null) throw new Error("Ange en giltig temperatur för lagen");
          if (brinePh.trim() && bp === null) throw new Error("Ange ett giltigt pH för lagen");
          await cooking.mutateAsync({ lot_id: row.lot_id, cook_start: haccpStockholmIso(start), cook_end: haccpStockholmIso(end), core_temp_c: numeric(value), comment: comment || null, brine_temp_c: bt, brine_ph: bp });
          setBrineTemp(""); setBrinePh("");
        }
        else await chilling.mutateAsync({ lot_id: row.lot_id, start_at: haccpStockholmIso(start), end_at: haccpStockholmIso(end), start_temp_c: startTemp ? numeric(startTemp) : null, end_temp_c: numeric(value), comment: comment || null });
      }
      qc.invalidateQueries({ queryKey: ["haccp_day"] });
      onSaved(); setValue(""); toast.success("Registreringen är sparad");
    } catch (e: any) { toast.error(e.message || "Kunde inte registrera"); }
    finally { setBusy(false); }
  };
  if (section === "utlastning") return <div className="mt-3"><DispatchTempForm kind={row.order_typ} orderId={row.order_id} onSaved={() => { qc.invalidateQueries({ queryKey: ["haccp_day"] }); onSaved(); }} /></div>;
  const yesNo = row.control_point_id && row.unit === "ja/nej";
  const weekly = row.period === "vecka";
  const journal = section === "kokning" || section === "nedkylning";
  return <div className="mt-3 space-y-3">
    {journal && <div className="grid gap-3 sm:grid-cols-2">
      <Label className="space-y-1">Start<Input aria-label="Start" className="min-h-11" type="datetime-local" value={start} onChange={e => setStart(e.target.value)} /></Label>
      <Label className="space-y-1">Slut<Input aria-label="Slut" className="min-h-11" type="datetime-local" value={end} onChange={e => setEnd(e.target.value)} /></Label>
      {section === "nedkylning" && <Label>Starttemperatur °C<Input aria-label="Starttemperatur" className="min-h-11 font-mono" inputMode="decimal" value={startTemp} onChange={e => setStartTemp(e.target.value)} /></Label>}
    </div>}
    {!yesNo && <Label className="block space-y-1">{section === "kokning" ? "Kärntemperatur °C" : section === "nedkylning" ? "Sluttemperatur °C" : "Temperatur °C"}
      <Input aria-label="Temperatur" className="min-h-11 font-mono" inputMode="decimal" value={value} onChange={e => setValue(e.target.value)} /></Label>}
    {section === "kokning" && <div className="grid gap-3 sm:grid-cols-2">
      <Label className="space-y-1">Lagens temperatur °C (högst 4)<Input aria-label="Lagens temperatur" className="min-h-11 font-mono" inputMode="decimal" value={brineTemp} onChange={e => setBrineTemp(e.target.value)} /></Label>
      <Label className="space-y-1">Lagens pH<Input aria-label="Lagens pH" className="min-h-11 font-mono" inputMode="decimal" value={brinePh} onChange={e => setBrinePh(e.target.value)} /></Label>
    </div>}
    {section === "mottagning" && <div className="grid gap-3 sm:grid-cols-2">
      <Label className="space-y-1">Mättid<Input aria-label="Mättid" className="min-h-11" type="datetime-local" value={measuredAt} onChange={e => setMeasuredAt(e.target.value)} /></Label>
      <Label className="space-y-1">Källa<select aria-label="Källa" className="min-h-11 w-full rounded-md border border-input bg-background px-2 text-sm" value={source} onChange={e => setSource(e.target.value)}>{RECEIVING_TEMP_SOURCES.map(s => <option key={s} value={s}>{s}</option>)}</select></Label>
    </div>}
    {journal && <Label className="block">Kommentar<Input aria-label="Registreringskommentar" className="min-h-11" value={comment} onChange={e => setComment(e.target.value)} /></Label>}
    <div className="flex flex-wrap gap-2">{yesNo ? <><Button className="min-h-11" variant="outline" disabled={busy} onClick={() => save(true)}>{weekly ? "Signera: utfört" : "Ja"}</Button><Button className="min-h-11" variant="outline" disabled={busy} onClick={() => save(false)}>{weekly ? "Inte godkänt" : "Nej"}</Button></> :
      <Button variant="outline" className="min-h-11" disabled={busy} onClick={() => save()}>{section === "kokning" ? "Registrera kokning" : section === "nedkylning" ? "Registrera nedkylning" : "Registrera temperatur"}</Button>}</div>
  </div>;
}