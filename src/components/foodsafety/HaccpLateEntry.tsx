import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { haccpTime } from "@/lib/haccp";
import { defaultTemperatureSign, parseHaccpTemperature, temperatureText, type TemperatureSign } from "@/lib/haccpTemperature";
import { applyToSelected, assessCookBatch, chillEndAt, chillStartAt, lateMeasuredAt, type CcpLimits } from "@/lib/haccpLateEntry";
import { TemperatureField } from "./TemperatureField";
import { TemperatureConfirmation } from "./TemperatureConfirmation";

const db = supabase as any;
const selectCls = "min-h-11 w-full rounded-md border border-input bg-background px-2 text-sm";
const nowTime = () => new Date().toLocaleTimeString("sv-SE", { timeZone: "Europe/Stockholm", hour: "2-digit", minute: "2-digit" });

function useStoreStaff(storeId: string) {
  return useQuery({ queryKey: ["haccp_store_staff", storeId], queryFn: async () => {
    const { data, error } = await db.rpc("haccp_store_measurers", { _store_id: storeId });
    if (error) throw error;
    const seen = new Set<string>();
    return ((data ?? []) as { id: string; name: string }[]).filter(s => !seen.has(s.id) && seen.add(s.id)).sort((a, b) => a.name.localeCompare(b.name, "sv"));
  } });
}

function StaffSelect({ storeId, value, onChange }: { storeId: string; value: string; onChange: (id: string, name: string) => void }) {
  const staff = useStoreStaff(storeId);
  return <Label className="block space-y-1">Mätt av<select aria-label="Mätt av" className={selectCls} value={value} onChange={e => onChange(e.target.value, staff.data?.find(s => s.id === e.target.value)?.name ?? "")}>
    <option value="">Välj person</option>{staff.data?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
  </select></Label>;
}

type Pending = { key: string; value: number; limitMax: number } | null;

export function LateTemperatures({ storeId, today, onSave = (args: any) => db.rpc("haccp_late_register_temps", args) }: { storeId: string; today: string; onSave?: (args: any) => Promise<{ data: any; error: any }> }) {
  const qc = useQueryClient();
  const [date, setDate] = useState(today);
  const [time, setTime] = useState(nowTime());
  const [by, setBy] = useState("");
  const [basis, setBasis] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [signs, setSigns] = useState<Record<string, TemperatureSign>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmed, setConfirmed] = useState<Record<string, number>>({});
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);
  const points = useQuery({ queryKey: ["haccp_late_points", storeId], queryFn: async () => {
    const { data, error } = await db.from("control_points").select("id,name,unit,limit_min,limit_max").eq("store_id", storeId).eq("active", true).eq("unit", "°C").order("name");
    if (error) throw error; return (data ?? []) as { id: string; name: string; unit: string; limit_min: number | null; limit_max: number | null }[];
  } });
  const save = async (extra: Record<string, number> = confirmed) => {
    if (busy) return;
    let at: string;
    try { at = lateMeasuredAt(date, time); } catch (e: any) { toast.error(e.message); return; }
    if (!by) return toast.error("Välj vem som mätte");
    if (basis.trim().length < 3) return toast.error("Ange underlag");
    const out: { control_point_id: string; value: number }[] = []; const errs: Record<string, string> = {};
    for (const p of points.data ?? []) {
      const raw = values[p.id]?.trim(); if (!raw) continue;
      const r = parseHaccpTemperature(raw, signs[p.id] ?? defaultTemperatureSign(p.limit_max), p.limit_max);
      if (r.ok === false) { errs[p.id] = r.error; continue; }
      if (r.requiresConfirmation && extra[p.id] !== r.value && p.limit_max != null) { setErrors(errs); setPending({ key: p.id, value: r.value, limitMax: p.limit_max }); return; }
      out.push({ control_point_id: p.id, value: r.value });
    }
    setErrors(errs);
    if (Object.keys(errs).length) return toast.error("Rätta de markerade värdena");
    if (!out.length) return toast.error("Fyll i minst ett värde");
    setBusy(true);
    const { data, error } = await onSave({ _store_id: storeId, _measured_at: at, _measured_by: by, _basis: basis.trim(), _values: out });
    setBusy(false);
    if (error) return toast.error(error.message || "Kunde inte spara");
    const dev = (data ?? []).filter((r: any) => r.status === "avvikelse").length;
    toast.success(`${out.length} mätningar efterregistrerade${dev ? `, ${dev} avvikelser skapade` : ""}`);
    setValues({}); setSigns({}); setConfirmed({});
    qc.invalidateQueries({ queryKey: ["haccp_day"] }); qc.invalidateQueries({ queryKey: ["haccp_late"] }); qc.invalidateQueries({ queryKey: ["haccp_late_devs"] });
  };
  return <div className="space-y-3">
    <div className="grid gap-3 sm:grid-cols-2">
      <Label className="space-y-1">Mätdatum<Input aria-label="Mätdatum" className="min-h-11" type="date" max={today} value={date} onChange={e => setDate(e.target.value)} /></Label>
      <Label className="space-y-1">Klockslag<Input aria-label="Klockslag" className="min-h-11" type="time" value={time} onChange={e => setTime(e.target.value)} /></Label>
      <StaffSelect storeId={storeId} value={by} onChange={id => setBy(id)} />
      <Label className="block space-y-1">Underlag<Input aria-label="Underlag" className="min-h-11" placeholder="Till exempel papperslista kyl vecka 49" value={basis} onChange={e => setBasis(e.target.value)} /></Label>
    </div>
    {points.isLoading && <p className="text-sm">Hämtar kontrollpunkter…</p>}
    {points.data?.length === 0 && <p className="text-sm text-muted-foreground">Butiken har inga temperaturpunkter.</p>}
    <div className="divide-y divide-border border-y border-border">{points.data?.map(p => <div key={p.id} className="py-2 space-y-1">
      <p className="text-sm font-medium">{p.name} <span className="font-normal text-muted-foreground">gräns {p.limit_min ?? "–"} till {p.limit_max ?? "–"} °C</span></p>
      <TemperatureField value={values[p.id] ?? ""} sign={signs[p.id] ?? defaultTemperatureSign(p.limit_max)} limitMax={p.limit_max} error={errors[p.id]} label={`Värde ${p.name}`} disabled={busy}
        onChange={v => { setValues(s => ({ ...s, [p.id]: v })); setErrors(s => ({ ...s, [p.id]: "" })); }} onSignChange={s => setSigns(x => ({ ...x, [p.id]: s }))} />
    </div>)}</div>
    <Button className="min-h-11 w-full sm:w-auto" disabled={busy || !points.data?.length} onClick={() => save()}>Spara efterregistrering</Button>
    <TemperatureConfirmation pending={pending} busy={busy} onCorrect={() => setPending(null)} onConfirm={() => { if (!pending) return; const next = { ...confirmed, [pending.key]: pending.value }; setConfirmed(next); setPending(null); void save(next); }} />
  </div>;
}

export function CookJournalForm({ storeId, today, onInsert = (row: any) => db.from("haccp_cook_journal").insert(row) }: { storeId: string; today: string; onInsert?: (row: any) => Promise<{ error: any }> }) {
  const qc = useQueryClient();
  const empty = { product: "", sheet: "", batch: "", weight: "", done: "", core: "", chillStart: "", chillEnd: "", endTemp: "", by: "", byName: "", basis: "", lot: "" };
  const [f, setF] = useState({ ...empty, date: today });
  const [coreSign, setCoreSign] = useState<TemperatureSign>(1);
  const [endSign, setEndSign] = useState<TemperatureSign>(1);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: any) => setF(s => ({ ...s, [k]: e.target.value }));
  const late = f.date < today;
  const limits = useQuery({ queryKey: ["haccp_ccp_limits"], queryFn: async () => { const { data, error } = await db.rpc("haccp_ccp_limits"); if (error) throw error; return data as CcpLimits; } });
  const products = useQuery({ queryKey: ["haccp_cooked_products"], queryFn: async () => {
    const { data, error } = await db.from("products").select("id,name,sku").eq("active", true).ilike("name", "%kokt%").neq("category", "Svenska specerivaror").order("name");
    if (error) throw error; return (data ?? []) as { id: string; name: string; sku: string | null }[];
  } });
  const lots = useQuery({ queryKey: ["haccp_cook_lots", f.product], enabled: !!f.product, queryFn: async () => {
    const { data, error } = await db.from("lots").select("id,lot_number,created_at").eq("product_id", f.product).order("created_at", { ascending: false }).limit(30);
    if (error) throw error; return (data ?? []) as { id: string; lot_number: string }[];
  } });
  const core = parseHaccpTemperature(f.core, coreSign, null);
  const endT = parseHaccpTemperature(f.endTemp, endSign, null);
  const preview = useMemo(() => {
    if (!limits.data || core.ok === false || !f.done) return null;
    try {
      const s = f.chillStart && f.chillEnd && endT.ok ? chillStartAt(f.date, f.done, f.chillStart) : null;
      const chill = s && endT.ok ? { startIso: s, endIso: chillEndAt(s, f.chillEnd), endTempC: endT.value } : null;
      return assessCookBatch(limits.data, core.value, chill);
    } catch { return null; }
  }, [limits.data, core, endT, f]);
  const save = async () => {
    if (busy) return;
    try {
      if (!f.product) throw new Error("Välj produkt");
      if (!f.sheet.trim()) throw new Error("Ange kokbladets Blad-ID eller partireferens");
      if (core.ok === false) throw new Error(`Kärntemperatur: ${core.error}`);
      if (!f.by) throw new Error("Välj vem som mätte");
      if (late && f.basis.trim().length < 3) throw new Error("Ange underlag för efterregistreringen");
      const doneAt = lateMeasuredAt(f.date, f.done);
      const anyChill = f.chillStart || f.chillEnd || f.endTemp;
      if (anyChill && (!f.chillStart || !f.chillEnd || endT.ok === false)) throw new Error("Ange nedkylningens start, slut och sluttemperatur");
      const chillStart = anyChill ? chillStartAt(f.date, f.done, f.chillStart) : null;
      const chillEnd = anyChill && chillStart ? chillEndAt(chillStart, f.chillEnd) : null;
      if (chillEnd && new Date(chillEnd) > new Date()) throw new Error("Nedkylningens slut får inte ligga i framtiden");
      const weight = f.weight.trim() ? Math.round(Number(f.weight.replace(",", ".")) * 10) / 10 : null;
      if (weight !== null && !(weight > 0)) throw new Error("Ange en giltig vikt");
      setBusy(true);
      const { error } = await onInsert({ store_id: storeId, cooked_on: f.date, product_id: f.product, sheet_ref: f.sheet.trim(), batch: f.batch.trim() || null, weight_kg: weight,
        cook_done_at: doneAt, core_temp_c: core.value, chill_start_at: chillStart, chill_end_at: chillEnd, chill_end_temp_c: anyChill && endT.ok ? endT.value : null,
        measured_by: f.by, measured_by_name: f.byName, basis: f.basis.trim() || null, lot_id: f.lot || null });
      if (error) throw new Error(error.code === "23505" ? "Satsen finns redan i kokjournalen" : error.message);
      toast.success(preview && !preview.ok ? "Satsen är sparad, avvikelse skapad" : "Satsen är sparad i kokjournalen");
      setF(s => ({ ...empty, date: s.date, by: s.by, byName: s.byName, basis: s.basis, product: s.product }));
      qc.invalidateQueries({ queryKey: ["haccp_late"] }); qc.invalidateQueries({ queryKey: ["haccp_late_devs"] });
    } catch (e: any) { toast.error(e.message || "Kunde inte spara"); }
    finally { setBusy(false); }
  };
  const l = limits.data;
  return <div className="space-y-3">
    {l && <p className="text-sm">Kärntemperatur minst <span className="font-mono">{l.core_min_c}</span> °C. Nedkylning till högst <span className="font-mono">{l.chill_max_c}</span> °C inom <span className="font-mono">{l.chill_max_minutes}</span> minuter.</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      <Label className="space-y-1">Datum<Input aria-label="Kokdatum" className="min-h-11" type="date" max={today} value={f.date} onChange={set("date")} /></Label>
      <Label className="space-y-1">Produkt<select aria-label="Produkt" className={selectCls} value={f.product} onChange={e => setF(s => ({ ...s, product: e.target.value, lot: "" }))}><option value="">Välj kokt artikel</option>{products.data?.map(p => <option key={p.id} value={p.id}>{p.name}{p.sku ? ` (${p.sku})` : ""}</option>)}</select></Label>
      <Label className="space-y-1">Blad-ID eller partireferens<Input aria-label="Blad-ID" className="min-h-11" value={f.sheet} onChange={set("sheet")} /></Label>
      <Label className="space-y-1">Sats eller hink<Input aria-label="Sats" className="min-h-11" value={f.batch} onChange={set("batch")} /></Label>
      <Label className="space-y-1">Vikt kg<Input aria-label="Vikt kg" className="min-h-11 font-mono" inputMode="decimal" value={f.weight} onChange={set("weight")} /></Label>
      <Label className="space-y-1">Koket klart<Input aria-label="Koket klart" className="min-h-11" type="time" value={f.done} onChange={set("done")} /></Label>
    </div>
    <div className="space-y-1"><Label>Kärntemperatur °C</Label><TemperatureField label="Kärntemperatur" value={f.core} sign={coreSign} onChange={v => setF(s => ({ ...s, core: v }))} onSignChange={setCoreSign} disabled={busy} /></div>
    <div className="grid gap-3 sm:grid-cols-2">
      <Label className="space-y-1">Nedkylning start<Input aria-label="Nedkylning start" className="min-h-11" type="time" value={f.chillStart} onChange={set("chillStart")} /></Label>
      <Label className="space-y-1">Nedkylning slut<Input aria-label="Nedkylning slut" className="min-h-11" type="time" value={f.chillEnd} onChange={set("chillEnd")} /></Label>
    </div>
    <div className="space-y-1"><Label>Sluttemperatur °C</Label><TemperatureField label="Sluttemperatur" value={f.endTemp} sign={endSign} onChange={v => setF(s => ({ ...s, endTemp: v }))} onSignChange={setEndSign} disabled={busy} /></div>
    <div className="grid gap-3 sm:grid-cols-2">
      <StaffSelect storeId={storeId} value={f.by} onChange={(id, name) => setF(s => ({ ...s, by: id, byName: name }))} />
      <Label className="block space-y-1">Underlag{late ? "" : " (valfritt i dag)"}<Input aria-label="Underlag kokjournal" className="min-h-11" placeholder="Till exempel papperskokblad O261103-N2VT-08" value={f.basis} onChange={set("basis")} /></Label>
      <Label className="space-y-1">Koppla till parti (valfritt)<select aria-label="Parti" className={selectCls} value={f.lot} disabled={!f.product} onChange={set("lot")}><option value="">Inget parti</option>{lots.data?.map(x => <option key={x.id} value={x.id}>{x.lot_number}</option>)}</select></Label>
    </div>
    {late && <p className="text-sm"><Badge variant="outline">Efterregistrerad</Badge> Kokdatum är före i dag. Posten märks som efterregistrerad.</p>}
    {preview && <p role="status" className={`text-sm ${preview.ok ? "" : "text-destructive"}`}>{preview.ok ? "Inom gränserna." : `Utanför gräns: ${preview.reasons.join(". ")}. En avvikelse skapas.`}{preview.minutes != null && ` Nedkylningstid ${preview.minutes} minuter.`}</p>}
    <Button className="min-h-11 w-full sm:w-auto" disabled={busy} onClick={save}>Spara sats i kokjournalen</Button>
  </div>;
}

const FIELDS = [["immediate_action", "Omedelbar åtgärd"], ["root_cause", "Grundorsak"], ["corrective_action", "Korrigerande åtgärd"], ["verification", "Verifiering"]] as const;
type Field = typeof FIELDS[number][0];
type Draft = Record<Field, string>;

export function DeviationActions({ storeId }: { storeId: string }) {
  const qc = useQueryClient();
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkField, setBulkField] = useState<Field>("immediate_action");
  const [bulkText, setBulkText] = useState("");
  const [busy, setBusy] = useState(false);
  const q = useQuery({ queryKey: ["haccp_late_devs", storeId], queryFn: async () => {
    const { data, error } = await db.from("deviations").select("id,source,title,description,created_at,immediate_action,root_cause,corrective_action,verification,actions_filled_by_name,actions_filled_at").eq("store_id", storeId).is("closed_at", null).in("source", ["control_record", "cook_journal"]).order("created_at").limit(500);
    if (error) throw error;
    const ids = (data ?? []).map((d: any) => d.id);
    const [rec, cook] = ids.length ? await Promise.all([
      db.from("control_records").select("deviation_id,measured_at,value_numeric,value_bool,entered_at,control_points(name,unit,limit_min,limit_max)").in("deviation_id", ids),
      db.from("haccp_cook_journal").select("deviation_id,cook_done_at,core_temp_c,chill_end_temp_c,chill_minutes,sheet_ref,is_late").in("deviation_id", ids),
    ]) : [{ data: [] }, { data: [] }];
    const recBy = new Map((rec.data ?? []).map((r: any) => [r.deviation_id, r])); const cookBy = new Map((cook.data ?? []).map((r: any) => [r.deviation_id, r]));
    return (data ?? []).map((d: any) => ({ ...d, rec: recBy.get(d.id) as any, cook: cookBy.get(d.id) as any }));
  } });
  const rows = q.data ?? [];
  const draftOf = (d: any): Draft => drafts[d.id] ?? { immediate_action: d.immediate_action ?? "", root_cause: d.root_cause ?? "", corrective_action: d.corrective_action ?? "", verification: d.verification ?? "" };
  const changed = rows.filter(d => drafts[d.id] && FIELDS.some(([k]) => (drafts[d.id][k] ?? "") !== (d[k] ?? "")));
  const saveAll = async () => {
    setBusy(true); let ok = 0; const fails: string[] = [];
    for (const d of changed) {
      const patch = Object.fromEntries(FIELDS.map(([k]) => [k, drafts[d.id][k].trim() || null]));
      const { error } = await db.from("deviations").update(patch).eq("id", d.id);
      if (error) fails.push(`${d.title}: ${error.message}`); else ok++;
    }
    setBusy(false);
    if (fails.length) toast.error(`Kunde inte spara ${fails.length}: ${fails[0]}`);
    if (ok) { toast.success(`${ok} avvikelser sparade`); setDrafts({}); setSelected([]); q.refetch(); qc.invalidateQueries({ queryKey: ["haccp_day"] }); }
  };
  return <div className="space-y-3">
    {q.isLoading && <p className="text-sm">Hämtar avvikelser…</p>}
    {q.isError && <p role="alert" className="text-sm">Kunde inte hämta avvikelserna</p>}
    {q.data && rows.length === 0 && <p className="text-sm text-muted-foreground">Inga öppna avvikelser från mätningar eller kokjournal.</p>}
    {rows.length > 0 && <div className="space-y-2 rounded-md border border-border p-3">
      <p className="text-sm font-medium">Kopiera text till markerade (<span className="font-mono">{selected.length}</span>)</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="min-h-11" onClick={() => setSelected(selected.length === rows.length ? [] : rows.map(r => r.id))}>{selected.length === rows.length ? "Avmarkera alla" : "Markera alla"}</Button>
        <select aria-label="Fält att kopiera till" className={`${selectCls} sm:w-56`} value={bulkField} onChange={e => setBulkField(e.target.value as Field)}>{FIELDS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
      </div>
      <Textarea aria-label="Text att kopiera" value={bulkText} onChange={e => setBulkText(e.target.value)} />
      <Button variant="outline" className="min-h-11" disabled={!selected.length || !bulkText.trim()} onClick={() => setDrafts(applyToSelected(Object.fromEntries(rows.map(d => [d.id, draftOf(d)])), selected, bulkField, bulkText.trim()))}>Kopiera till markerade</Button>
    </div>}
    <div className="divide-y divide-border border-y border-border">{rows.map(d => { const dr = draftOf(d); const r = d.rec; const c = d.cook; const cp = r?.control_points; return <div key={d.id} className="py-3 space-y-2 break-words">
      <div className="flex items-start gap-3">
        <Checkbox aria-label={`Markera ${d.title}`} className="mt-1 h-5 w-5" checked={selected.includes(d.id)} onCheckedChange={v => setSelected(s => v ? [...s, d.id] : s.filter(x => x !== d.id))} />
        <div className="min-w-0 space-y-0.5 text-sm">
          <p className="font-medium">{d.title}</p>
          {r && <p><span className="font-mono">{haccpTime(r.measured_at)}</span> · {cp?.name} · Värde <span className="font-mono">{r.value_numeric != null ? `${temperatureText(Number(r.value_numeric))} ${cp?.unit ?? ""}` : r.value_bool === false ? "Nej" : "–"}</span> · Gräns <span className="font-mono">{cp?.limit_min ?? "–"} till {cp?.limit_max ?? "–"}</span>{r.entered_at && <> · <Badge variant="outline">Efterregistrerad</Badge></>}</p>}
          {c && <p><span className="font-mono">{haccpTime(c.cook_done_at)}</span> · Kokjournal blad {c.sheet_ref} · Kärna <span className="font-mono">{c.core_temp_c} °C</span>{c.chill_end_temp_c != null && <> · Slut <span className="font-mono">{c.chill_end_temp_c} °C, {c.chill_minutes} min</span></>}{c.is_late && <> · <Badge variant="outline">Efterregistrerad</Badge></>}</p>}
          {!r && !c && <p><span className="font-mono">{haccpTime(d.created_at)}</span> · {d.description}</p>}
          {d.actions_filled_at && <p className="text-muted-foreground">Ifyllt av {d.actions_filled_by_name || "okänd"}, {haccpTime(d.actions_filled_at)}</p>}
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">{FIELDS.map(([k, t]) => <Label key={k} className="block space-y-1 text-xs">{t}<Textarea aria-label={`${t} ${d.title}`} className="min-h-16 text-sm" value={dr[k]} onChange={e => setDrafts(s => ({ ...s, [d.id]: { ...draftOf(d), [k]: e.target.value } }))} /></Label>)}</div>
      <Link className="inline-block min-h-11 py-2 text-sm underline" to={`/food-safety?avvikelse=${d.id}`}>Stäng avvikelsen</Link>
    </div>; })}</div>
    {rows.length > 0 && <Button className="min-h-11 w-full sm:w-auto" disabled={busy || !changed.length} onClick={saveAll}>Spara alla ({changed.length})</Button>}
  </div>;
}

export default function HaccpLateEntry({ storeId, today }: { storeId: string; today: string }) {
  const allowed = useQuery({ queryKey: ["haccp_can_late_register"], queryFn: async () => { const { data, error } = await db.rpc("haccp_can_late_register"); if (error) throw error; return data === true; } });
  if (!allowed.data) return null;
  return <section aria-label="Efterregistrering" className="space-y-3 border-t border-border pt-6 min-w-0">
    <h2 className="font-heading text-lg">Efterregistrering</h2>
    <p className="text-sm">För över verkliga uppgifter från papper. Varje post visar mättid, vem som mätte, när och av vem den fördes in och underlaget. Inget befintligt skrivs över.</p>
    <Tabs defaultValue="temp">
      <TabsList className="flex h-auto flex-wrap justify-start"><TabsTrigger className="min-h-11" value="temp">Temperaturer</TabsTrigger><TabsTrigger className="min-h-11" value="cook">Kokjournal</TabsTrigger><TabsTrigger className="min-h-11" value="dev">Avvikelser</TabsTrigger></TabsList>
      <TabsContent value="temp"><LateTemperatures storeId={storeId} today={today} /></TabsContent>
      <TabsContent value="cook"><CookJournalForm storeId={storeId} today={today} /></TabsContent>
      <TabsContent value="dev"><DeviationActions storeId={storeId} /></TabsContent>
    </Tabs>
  </section>;
}
