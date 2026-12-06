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
    const { data, error } = await supabase.from("sumup_catalog_runs").select("merchant_code,kind,status,rows,actor,started_at,finished_at,message,details").order("started_at", { ascending: false }).limit(200);
    if (error) throw error; return (data ?? []) as CatalogRun[];
  }});
  return <Card className="min-w-0">
    <CardHeader className="pb-2"><CardTitle className="text-sm">Katalogimport SumUp</CardTitle></CardHeader>
    <CardContent className="space-y-3 text-xs">
      {runs.error && <p role="alert" className="text-destructive">Kunde inte läsa körningsloggen.</p>}
      {merchants.map(m => {
        const mine = (runs.data ?? []).filter(r => r.merchant_code === m.merchant_code);
        const exp = mine.find(r => r.kind === "export"); const imp = mine.find(r => r.kind === "import");
        const alarms = catalogImportAlarms(m, mine, new Date());
        const d = (imp?.details ?? {}) as Record<string, number | null>;
        return <div key={m.merchant_code} className="min-w-0 space-y-1 rounded-md border border-border/60 p-2">
          <p className="break-words font-medium">{m.stores?.name ?? m.label ?? m.merchant_code} <span className="font-mono text-muted-foreground">{m.merchant_code}</span> · Robot {m.catalog_robot_enabled ? "aktiverad" : "av"}</p>
          {alarms.map(a => <div key={a} className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1.5"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" /><span>{a}</span></div>)}
          <p className="break-words">Senaste export: {exp ? <>{when(exp.started_at, m.timezone)} · <span className="font-mono tabular-nums">{exp.rows ?? 0}</span> rader · {exp.actor === "robot" ? "robot" : "panel"}</> : "—"}</p>
          <p className="break-words">Senaste import: {imp ? <>{when(imp.started_at, m.timezone)} · {imp.status === "ok" ? "ok" : "fel"} · skapade <span className="font-mono tabular-nums">{d.created ?? 0}</span>, uppdaterade <span className="font-mono tabular-nums">{d.updated ?? 0}</span>, fel <span className="font-mono tabular-nums">{d.failed ?? 0}</span>{imp.message ? ` · ${imp.message}` : ""}</> : "—"}</p>
        </div>;
      })}
      {merchants.length === 0 && <p className="text-muted-foreground">Ingen SumUp-profil.</p>}
    </CardContent>
  </Card>;
}
