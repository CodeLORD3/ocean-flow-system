import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { haccpTime } from "@/lib/haccp";
import { addDays } from "@/lib/haccpWeek";
import { enteredAfterSigning, isLateEntry, stockholmDay } from "@/lib/haccpLateEntry";
import { temperatureText } from "@/lib/haccpTemperature";

const db = supabase as any;
type Item = { key: string; day: string; enteredAt: string | null; late: boolean; text: string; detail: string; deviation: boolean };

/** Kokjournal och efterregistrerade poster för en period. Läses live; signerade dagars ögonblicksbild rörs inte. */
export function useHaccpLateRecords(storeId: string, from: string, to: string) {
  return useQuery({ queryKey: ["haccp_late", storeId, from, to], queryFn: async () => {
    const lo = new Date(`${addDays(from, -1)}T00:00:00Z`).toISOString(); const hi = new Date(`${addDays(to, 2)}T00:00:00Z`).toISOString();
    const { data: pts, error: pe } = await db.from("control_points").select("id,name,unit").eq("store_id", storeId);
    if (pe) throw pe;
    const ptBy = new Map((pts ?? []).map((p: any) => [p.id, p]));
    const [rec, cook, ice] = await Promise.all([
      pts?.length ? db.from("control_records").select("id,control_point_id,value_numeric,status,measured_at,measured_by_name,entered_at,entered_by_name,entry_basis").in("control_point_id", pts.map((p: any) => p.id)).not("entered_at", "is", null).gte("measured_at", lo).lt("measured_at", hi).order("measured_at") : { data: [] },
      db.from("haccp_cook_journal").select("id,cooked_on,sheet_ref,batch,weight_kg,cook_done_at,core_temp_c,chill_start_at,chill_end_at,chill_end_temp_c,chill_minutes,status,measured_by_name,basis,is_late,entered_at,entered_by_name,products(name),lots(lot_number)").eq("store_id", storeId).gte("cooked_on", from).lte("cooked_on", to).order("cook_done_at"),
      db.from("instrument_ice_tests").select("id,tested_on,reading_c,approved,action,measured_by_name,created_at,instruments(name)").eq("store_id", storeId).gte("tested_on", from).lte("tested_on", to),
    ]);
    for (const r of [rec, cook, ice]) if ((r as any).error) throw (r as any).error;
    const by = (n?: string | null) => n || "okänd";
    const items: Item[] = [];
    for (const r of rec.data ?? []) { const p: any = ptBy.get(r.control_point_id); const day = stockholmDay(r.measured_at);
      items.push({ key: `r${r.id}`, day, enteredAt: r.entered_at, late: true, deviation: r.status === "avvikelse",
        text: `${p?.name ?? "Kontrollpunkt"} ${temperatureText(Number(r.value_numeric))} ${p?.unit ?? ""}, mätt ${haccpTime(r.measured_at)} av ${by(r.measured_by_name)}`,
        detail: `Införd ${haccpTime(r.entered_at)} av ${by(r.entered_by_name)}. Underlag: ${r.entry_basis ?? ""}` }); }
    for (const c of cook.data ?? []) items.push({ key: `c${c.id}`, day: c.cooked_on, enteredAt: c.entered_at, late: c.is_late, deviation: c.status === "avvikelse",
      text: `Kokjournal ${c.products?.name ?? ""}, blad ${c.sheet_ref}${c.batch ? `, sats ${c.batch}` : ""}${c.weight_kg != null ? `, ${temperatureText(Number(c.weight_kg))} kg` : ""}. Koket klart ${haccpTime(c.cook_done_at)}, kärna ${temperatureText(Number(c.core_temp_c))} °C${c.chill_end_at ? `. Nedkylning ${haccpTime(c.chill_start_at)} till ${haccpTime(c.chill_end_at)} (${c.chill_minutes} min), slut ${temperatureText(Number(c.chill_end_temp_c))} °C` : ""}${c.lots?.lot_number ? `. Parti ${c.lots.lot_number}` : ""}. Mätt av ${by(c.measured_by_name)}`,
      detail: `Införd ${haccpTime(c.entered_at)} av ${by(c.entered_by_name)}${c.basis ? `. Underlag: ${c.basis}` : ""}` });
    for (const t of ice.data ?? []) if (isLateEntry(t.tested_on, t.created_at)) items.push({ key: `i${t.id}`, day: t.tested_on, enteredAt: t.created_at, late: true, deviation: !t.approved,
      text: `Isvattentest ${t.instruments?.name ?? ""} ${temperatureText(Number(t.reading_c))} °C, ${t.approved ? "godkänt" : "inte godkänt"}, mätt av ${t.measured_by_name}${t.action ? `. Åtgärd: ${t.action}` : ""}`,
      detail: `Införd ${haccpTime(t.created_at)}` });
    return items;
  } });
}

function Row({ i }: { i: Item }) {
  return <li className="py-2 text-sm break-words space-y-0.5">
    <p>{i.late && <Badge variant="outline" className="mr-1">Efterregistrerad</Badge>}{i.deviation && <Badge variant="destructive" className="mr-1">Avvikelse</Badge>}{i.text}</p>
    <p className="text-muted-foreground">{i.detail}</p>
  </li>;
}

export default function HaccpLateRecords({ storeId, day, signedAt }: { storeId: string; day: string; signedAt?: string | null }) {
  const q = useHaccpLateRecords(storeId, day, day);
  const items = q.data ?? [];
  if (q.isError) return <p role="alert" className="text-sm">Kunde inte hämta kokjournal och efterregistreringar</p>;
  const afterSign = items.filter(i => enteredAfterSigning(i.enteredAt, signedAt));
  const rest = items.filter(i => !afterSign.includes(i));
  const cook = rest.filter(i => i.key.startsWith("c")); const other = rest.filter(i => !i.key.startsWith("c"));
  return <section aria-label="Kokjournal och efterregistrering" className="rounded-md border border-border bg-card p-4 space-y-3 min-w-0">
    <h2 className="font-heading text-lg">Kokjournal per sats</h2>
    {cook.length ? <ul className="divide-y divide-border">{cook.map(i => <Row key={i.key} i={i} />)}</ul> : <p className="text-sm text-muted-foreground">Inga satser i kokjournalen denna dag.</p>}
    {other.length > 0 && <><h3 className="font-medium">Efterregistrerat</h3><ul className="divide-y divide-border">{other.map(i => <Row key={i.key} i={i} />)}</ul></>}
    {afterSign.length > 0 && <><h3 className="font-medium">Efterregistrerat efter signering</h3><p className="text-sm text-muted-foreground">Dagen signerades {haccpTime(signedAt ?? null)}. Signeringens innehåll är oförändrat.</p><ul className="divide-y divide-border">{afterSign.map(i => <Row key={i.key} i={i} />)}</ul></>}
  </section>;
}

export function HaccpLateWeekList({ storeId, from, to, signed }: { storeId: string; from: string; to: string; signed: Record<string, string | null> }) {
  const q = useHaccpLateRecords(storeId, from, to);
  const items = (q.data ?? []).filter(i => i.late);
  return <div className="space-y-2"><h3 className="font-medium">Efterregistrerat denna vecka (<span className="font-mono">{items.length}</span>)</h3>
    {items.length === 0 ? <p className="text-sm text-muted-foreground">Inga efterregistrerade poster.</p> : <ul className="divide-y divide-border">{items.map(i => <li key={i.key}><Row i={i} />{enteredAfterSigning(i.enteredAt, signed[i.day]) && <p className="text-xs text-muted-foreground">Efterregistrerat efter signering av {i.day}</p>}</li>)}</ul>}
  </div>;
}
