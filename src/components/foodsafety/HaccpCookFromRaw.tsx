import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { haccpStockholmIso } from "@/lib/haccp";
import { parseTemp } from "@/lib/haccpWeek";
import { lotHoldMessage } from "@/lib/lotHold";

type Source = { lot_id: string; lot_number: string; product_name: string; location_id: string; location_name: string; available_kg: number; best_before: string | null };
type Product = { id: string; name: string; sku: string | null; shelf_life_days: number };
const kg = (v: string) => { const t = v.trim().replace(",", "."); if (!/^\d+(\.\d)?$/.test(t)) return null; const n = Number(t); return n > 0 ? n : null; };
const fmtKg = (n: number) => n.toLocaleString("sv-SE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const selectClass = "min-h-11 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm";

export function HaccpCookFromRaw({ storeId, onSaved }: { storeId: string; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState("");
  const [product, setProduct] = useState("");
  const [raw, setRaw] = useState(""); const [cooked, setCooked] = useState("");
  const [start, setStart] = useState(""); const [end, setEnd] = useState("");
  const [core, setCore] = useState(""); const [brineTemp, setBrineTemp] = useState(""); const [brinePh, setBrinePh] = useState("");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [submissionId, setSubmissionId] = useState(() => crypto.randomUUID());
  const qc = useQueryClient();
  const options = useQuery({
    queryKey: ["haccp_cooking_options", storeId], enabled: open,
    queryFn: async () => { const { data, error } = await supabase.rpc("haccp_cooking_options", { _store_id: storeId }); if (error) throw error; return data as { sources: Source[]; products: Product[] }; },
  });
  const sources = options.data?.sources ?? [];
  const products = options.data?.products ?? [];
  const chosen = useMemo(() => sources.find(s => `${s.lot_id}|${s.location_id}` === source), [sources, source]);

  const save = async () => {
    setBusy(true);
    try {
      if (!chosen) throw new Error("Välj råvaruparti");
      if (!product) throw new Error("Välj artikel för den kokta varan");
      const r = kg(raw), c = kg(cooked);
      if (r === null || c === null) throw new Error("Ange vikt in och vikt ut i kg med högst en decimal");
      if (r > Number(chosen.available_kg)) throw new Error(`Det finns bara ${fmtKg(Number(chosen.available_kg))} kg i partiet`);
      if (!start || !end) throw new Error("Ange när kokningen började och slutade");
      const ct = parseTemp(core); if (ct === null) throw new Error("Ange kärntemperaturen");
      const bt = parseTemp(brineTemp), bp = parseTemp(brinePh);
      if (brineTemp.trim() && bt === null) throw new Error("Ange en giltig temperatur för lagen");
      if (brinePh.trim() && bp === null) throw new Error("Ange ett giltigt pH för lagen");
      const { data, error } = await supabase.rpc("haccp_cook_from_raw", {
        _store_id: storeId, _source_lot_id: chosen.lot_id, _location_id: chosen.location_id, _target_product_id: product,
        _raw_weight: r, _cooked_weight: c, _cook_start: haccpStockholmIso(start), _cook_end: haccpStockholmIso(end),
        _core_temp_c: ct, _brine_temp_c: bt as number, _brine_ph: bp as number, _comment: comment.trim(), _submission_id: submissionId,
      });
      if (error) throw error;
      const res = data as { status?: string; brine_status?: string };
      const bad = res?.status === "avvikelse" || res?.brine_status === "avvikelse";
      if (bad) toast.warning("Kokningen är sparad med avvikelse. Det kokta partiet är spärrat tills avvikelsen stängs.");
      else toast.success("Kokningen är sparad och det kokta partiet är skapat");
      for (const key of ["haccp_day", "haccp_cooking_options", "cooking_records", "deviations", "lots"]) qc.invalidateQueries({ queryKey: [key] });
      setSubmissionId(crypto.randomUUID());
      setSource(""); setProduct(""); setRaw(""); setCooked(""); setStart(""); setEnd(""); setCore(""); setBrineTemp(""); setBrinePh(""); setComment(""); setOpen(false);
      onSaved();
    } catch (e) { toast.error(lotHoldMessage(e, "Kokningen kunde inte sparas")); }
    finally { setBusy(false); }
  };

  if (!open) return <Button variant="outline" className="min-h-11 w-full sm:w-auto" onClick={() => setOpen(true)}>Koka från råvaruparti</Button>;
  return <div className="rounded-md border border-border p-3 space-y-3 min-w-0">
    <h3 className="font-medium">Koka från råvaruparti</h3>
    <p className="text-sm text-muted-foreground">Råvaran dras från lagret och ett nytt kokt parti skapas med bäst före från artikelns hållbarhet.</p>
    {options.isLoading ? <p className="text-sm">Hämtar partier…</p> : options.error ? <p className="text-sm text-destructive">{lotHoldMessage(options.error, "Kunde inte hämta partier")}</p> : <>
      <Label className="block space-y-1">Råvaruparti
        <select aria-label="Råvaruparti" className={selectClass} value={source} onChange={e => setSource(e.target.value)}>
          <option value="">Välj parti</option>
          {sources.map(s => <option key={`${s.lot_id}|${s.location_id}`} value={`${s.lot_id}|${s.location_id}`}>{s.lot_number} · {s.product_name} · {fmtKg(Number(s.available_kg))} kg · {s.location_name}{s.best_before ? ` · bäst före ${s.best_before}` : ""}</option>)}
        </select>
      </Label>
      {sources.length === 0 && <p className="text-sm text-muted-foreground">Inga ospärrade råvarupartier med saldo i butikens lager.</p>}
      <Label className="block space-y-1">Artikel för den kokta varan
        <select aria-label="Kokt artikel" className={selectClass} value={product} onChange={e => setProduct(e.target.value)}>
          <option value="">Välj artikel</option>
          {products.map(p => <option key={p.id} value={p.id}>{p.name}{p.sku ? ` (${p.sku})` : ""} · {p.shelf_life_days} dagar</option>)}
        </select>
      </Label>
      <div className="grid gap-3 sm:grid-cols-2">
        <Label className="space-y-1">Vikt in, rå (kg)<Input aria-label="Vikt in" className="min-h-11 font-mono" inputMode="decimal" value={raw} onChange={e => setRaw(e.target.value)} /></Label>
        <Label className="space-y-1">Vikt ut, kokt (kg)<Input aria-label="Vikt ut" className="min-h-11 font-mono" inputMode="decimal" value={cooked} onChange={e => setCooked(e.target.value)} /></Label>
        <Label className="space-y-1">Kokning start<Input aria-label="Kokning start" className="min-h-11" type="datetime-local" value={start} onChange={e => setStart(e.target.value)} /></Label>
        <Label className="space-y-1">Kokning slut<Input aria-label="Kokning slut" className="min-h-11" type="datetime-local" value={end} onChange={e => setEnd(e.target.value)} /></Label>
        <Label className="space-y-1">Kärntemperatur °C (minst 75)<Input aria-label="Kärntemperatur" className="min-h-11 font-mono" inputMode="decimal" value={core} onChange={e => setCore(e.target.value)} /></Label>
        <Label className="space-y-1">Lagens temperatur °C (högst 4)<Input aria-label="Lagens temperatur råvara" className="min-h-11 font-mono" inputMode="decimal" value={brineTemp} onChange={e => setBrineTemp(e.target.value)} /></Label>
        <Label className="space-y-1">Lagens pH<Input aria-label="Lagens pH råvara" className="min-h-11 font-mono" inputMode="decimal" value={brinePh} onChange={e => setBrinePh(e.target.value)} /></Label>
        <Label className="space-y-1">Kommentar<Input aria-label="Kommentar kokning" className="min-h-11" value={comment} onChange={e => setComment(e.target.value)} /></Label>
      </div>
    </>}
    <div className="flex flex-wrap gap-2">
      <Button className="min-h-11" disabled={busy || options.isLoading} onClick={save}>Registrera kokning</Button>
      <Button variant="ghost" className="min-h-11" disabled={busy} onClick={() => setOpen(false)}>Avbryt</Button>
    </div>
  </div>;
}
