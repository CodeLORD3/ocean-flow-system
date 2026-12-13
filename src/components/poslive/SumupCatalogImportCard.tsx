import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSumupHealth } from "@/hooks/useSumupHealth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle } from "lucide-react";
import { catalogImportAlarms, type CatalogRun } from "@/lib/sumupCatalogAlarms";

const when = (v: string | null | undefined, tz: string) => v ? new Date(v).toLocaleString("sv-SE", { timeZone: tz }) : "—";

/** Systemstatus: senaste katalogexport och robotimport per SumUp-profil, med larm. */
export function SumupCatalogImportCard() {
  const { data } = useSumupHealth();
  const merchants = data?.merchants ?? [];
  const runs = useQuery({ queryKey: ["sumup-catalog-runs"], refetchInterval: 60_000, queryFn: async () => {
    const { data, error } = await supabase.from("sumup_catalog_runs").select("merchant_code,kind,status,rows,actor,started_at,finished_at,message,details,excluded").order("started_at", { ascending: false }).limit(200);
    if (error) throw error; return (data ?? []) as CatalogRun[];
  }});
  const morning = useQuery({ queryKey: ["inkop-morgonrutin-senaste"], refetchInterval: 60_000, queryFn: async () => {
    const { data, error } = await supabase.from("inkop_morgonrutin_runs").select("started_at,finished_at,status,message,error").order("started_at", { ascending: false }).limit(1).maybeSingle();
    if (error) throw error; return data;
  }});
  const mr = morning.data;
  return <Card className="min-w-0">
    <CardHeader className="pb-2"><CardTitle className="text-sm">Katalogimport SumUp</CardTitle></CardHeader>
    <CardContent className="space-y-3 text-xs">
      {runs.error && <p role="alert" className="text-destructive">Kunde inte läsa körningsloggen.</p>}
      {merchants.map(m => {
        const mine = (runs.data ?? []).filter(r => r.merchant_code === m.merchant_code);
        const exp = mine.find(r => r.kind === "export"); const imp = mine.find(r => r.kind === "import");
        const alarms = catalogImportAlarms(m, mine, new Date());
        const d = (imp?.details ?? {}) as Record<string, number | null>;
        const snap = mine.find(r => r.kind === "snapshot" && r.status === "ok");
        const sd = (snap?.details ?? {}) as { with_sku?: number; duplicate_skus?: unknown[]; unknown_skus_count?: number };
        const ex = ((exp as { excluded?: Record<string, number> } | undefined)?.excluded ?? {});
        const ed = (exp?.actor === "panel" ? { updates: ex.updates, creates: ex.creates, excluded_duplicates: Array(ex.dubblett_i_sumup ?? 0), barcode_collisions: Array(ex.streckkodskollision ?? 0), images_skipped_webp: ex.images_skipped_webp, images_skipped_other: ex.images_skipped_other, hidden: ex.hidden, excluded_category: ex.kategori_ej_kassa } : exp?.details ?? {}) as { updates?: number; creates?: number; excluded_duplicates?: unknown[]; barcode_collisions?: unknown[]; images_skipped_webp?: number; images_skipped_other?: number; hidden?: number; excluded_category?: number };
        return <div key={m.merchant_code} className="min-w-0 space-y-1 rounded-md border border-border/60 p-2">
          <p className="break-words font-medium">{m.stores?.name ?? m.label ?? m.merchant_code} <span className="font-mono text-muted-foreground">{m.merchant_code}</span> · Robot {m.catalog_robot_enabled ? "aktiverad" : "av"}</p>
          {alarms.map(a => <div key={a} className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1.5"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" /><span>{a}</span></div>)}
          <p className="break-words">Senaste ögonblicksbild: {snap ? <>{when(snap.started_at, m.timezone)} · <span className="font-mono tabular-nums">{snap.rows ?? 0}</span> rader, med SKU <span className="font-mono tabular-nums">{sd.with_sku ?? 0}</span>, dubblett-SKU <span className="font-mono tabular-nums">{sd.duplicate_skus?.length ?? 0}</span>, okända SKU <span className="font-mono tabular-nums">{sd.unknown_skus_count ?? 0}</span> · {snap.actor === "robot" ? "robot" : "panel"}</> : "—"}</p>
          <p className="break-words">Senaste export: {exp ? <>{when(exp.started_at, m.timezone)} · {exp.status === "ok" ? <><span className="font-mono tabular-nums">{exp.rows ?? 0}</span> rader · uppdateras <span className="font-mono tabular-nums">{ed.updates ?? 0}</span>, skapas <span className="font-mono tabular-nums">{ed.creates ?? 0}</span>, uteslutna <span className="font-mono tabular-nums">{ed.excluded_duplicates?.length ?? 0}</span>, kollisioner <span className="font-mono tabular-nums">{ed.barcode_collisions?.length ?? 0}</span>, bilder utelämnade <span className="font-mono tabular-nums">{(ed.images_skipped_webp ?? 0) + (ed.images_skipped_other ?? 0)}</span> (webp <span className="font-mono tabular-nums">{ed.images_skipped_webp ?? 0}</span>), dolda <span className="font-mono tabular-nums">{ed.hidden ?? 0}</span>, kategori ej kassa <span className="font-mono tabular-nums">{ed.excluded_category ?? (exp as { excluded?: Record<string, number> }).excluded?.kategori_ej_kassa ?? 0}</span></> : <>nekad{exp.message ? ` (${exp.message})` : ""}</>} · {exp.actor === "robot" ? "robot" : "panel"}</> : "—"}</p>
          <p className="break-words">Senaste import: {imp ? <>{when(imp.started_at, m.timezone)} · {imp.status === "ok" ? "ok" : "fel"} · skapade <span className="font-mono tabular-nums">{d.created ?? 0}</span>, uppdaterade <span className="font-mono tabular-nums">{d.updated ?? 0}</span>, fel <span className="font-mono tabular-nums">{d.failed ?? 0}</span>{imp.message ? ` · ${imp.message}` : ""}</> : "—"}</p>
        </div>;
      })}
      <p className="break-words">Morgonrutin inköp: {mr ? <>{when(mr.started_at, "Europe/Stockholm")} · {!mr.finished_at ? "pågår" : mr.status === "ok" ? "ok" : mr.status === "delvis" ? "delvis" : "fel"}{mr.message ? ` · ${mr.message}` : ""}{mr.error ? ` · ${mr.error}` : ""}</> : "ingen körning ännu"}</p>
      {merchants.length === 0 && <p className="text-muted-foreground">Ingen SumUp-profil.</p>}
    </CardContent>
  </Card>;
}
