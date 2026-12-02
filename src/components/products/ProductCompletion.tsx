import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Pencil, SkipForward, Sparkles, Undo2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ALLERGENS, allergenLabel } from "@/lib/catering";
import type { Json } from "@/integrations/supabase/types";

export const COMPLETION_FIELD_LABELS: Record<string, string> = {
  latin_name: "Latinskt namn", species_group: "Artgrupp", fao_code: "FAO-kod", origin: "Ursprung",
  shelf_life_days: "Hållbarhet (dagar)", shelf_life_open_days: "Hållbarhet öppnad (dagar)", allergens: "Allergener",
  hs_code: "Tulltaxenummer", weight_per_piece: "Vikt per styck (kg)", image_url: "Bild (adress)",
};
const NUMERIC = new Set(["shelf_life_days", "shelf_life_open_days", "weight_per_piece"]);

type QueueRow = { id: string; product_id: string; field: string; suggestion: Json | null; suggestion_source: string | null; suggestion_note: string | null; status: string };
type Prod = { id: string; name: string; sku: string; category: string | null };
type Run = { id: string; label: string | null; started_at: string; undone_at: string | null; summary: Json | null };

async function readAll<T>(build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build(from, from + 999);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

const fmtValue = (field: string, v: Json | null) =>
  v == null ? "" : field === "allergens" && Array.isArray(v) ? (v.length ? v.map(k => allergenLabel(String(k))).join(", ") : "Inga allergener") : String(v);
const fmtTime = (s: string) => new Date(s).toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short" });

export default function ProductCompletion({ onBack }: { onBack: () => void }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [field, setField] = useState("");
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(100);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [draftAllergens, setDraftAllergens] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const data = useQuery({ queryKey: ["product-completion"], queryFn: async () => {
    const [queue, products, runs] = await Promise.all([
      readAll<QueueRow>((a, b) => supabase.from("product_completion_queue").select("id,product_id,field,suggestion,suggestion_source,suggestion_note,status").eq("status", "öppen").order("id").range(a, b)),
      readAll<Prod>((a, b) => supabase.from("products").select("id,name,sku,category").eq("active", true).order("id").range(a, b)),
      supabase.from("product_completion_runs").select("id,label,started_at,undone_at,summary").order("started_at", { ascending: false }).limit(10),
    ]);
    if (runs.error) throw runs.error;
    return { queue, products: new Map(products.map(p => [p.id, p])), runs: (runs.data ?? []) as Run[] };
  }});
  const refresh = () => { qc.invalidateQueries({ queryKey: ["product-completion"] }); qc.invalidateQueries({ queryKey: ["products"] }); };
  const queue = data.data?.queue ?? [];
  const products = data.data?.products ?? new Map<string, Prod>();
  const categories = useMemo(() => [...new Set(queue.map(q => products.get(q.product_id)?.category ?? "Utan kategori"))].sort((a, b) => a.localeCompare(b, "sv")), [queue, products]);
  const perField = useMemo(() => { const m: Record<string, number> = {}; queue.forEach(q => { m[q.field] = (m[q.field] ?? 0) + 1; }); return m; }, [queue]);
  const filtered = useMemo(() => queue.filter(q => {
    const p = products.get(q.product_id);
    return (!field || q.field === field) && (!category || (p?.category ?? "Utan kategori") === category)
      && `${p?.name ?? ""} ${p?.sku ?? ""}`.toLocaleLowerCase("sv").includes(search.toLocaleLowerCase("sv"));
  }).sort((a, b) => Number(b.suggestion != null) - Number(a.suggestion != null) || (products.get(a.product_id)?.name ?? "").localeCompare(products.get(b.product_id)?.name ?? "", "sv")), [queue, products, field, category, search]);
  const withSuggestion = filtered.filter(q => q.suggestion != null && q.field !== "allergens");

  const call = async (fn: () => PromiseLike<{ data: unknown; error: { message: string } | null }>, ok: (d: unknown) => string) => {
    setBusy(true);
    try { const { data: d, error } = await fn(); if (error) throw error; toast({ title: ok(d) }); refresh(); }
    catch (e) { toast({ title: "Det gick inte", description: e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e), variant: "destructive" }); }
    finally { setBusy(false); }
  };
  const decide = (ids: string[], action: "godkann" | "andra" | "hoppa", value?: Json) =>
    call(() => supabase.rpc("product_completion_decide", { p_ids: ids, p_action: action, p_value: value ?? null }), d => `${d} rader uppdaterade`).then(() => setEditing(null));
  const saveEdit = (q: QueueRow) => {
    let v: Json;
    if (q.field === "allergens") v = draftAllergens;
    else if (NUMERIC.has(q.field)) { const n = Number(draft.replace(",", ".")); if (!draft.trim() || !Number.isFinite(n) || n < 0) { toast({ title: "Ange ett tal", variant: "destructive" }); return; } v = n; }
    else { if (!draft.trim()) { toast({ title: "Fältet är tomt", variant: "destructive" }); return; } v = draft.trim(); }
    decide([q.id], "andra", v);
  };
  const aiFields = ["latin_name", "species_group", "fao_code", "hs_code"];

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="h-4 w-4 mr-1" />Produkter</Button>
        <h1 className="text-xl font-heading font-bold">Produktkomplettering</h1>
      </div>
      <p className="text-sm text-muted-foreground">Saknade uppgifter på aktiva produkter. Automatisk ifyllnad tar bara från förälderprodukt, artregister, hållbarhetsregler och förälderns bild, och skriver aldrig över ifyllda värden. Allt annat godkänns här. Allergener fylls aldrig i automatiskt – de räknas som kontrollerade först när du bekräftar dem.</p>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={busy} onClick={() => call(() => supabase.rpc("product_completion_autofill", { p_label: "Manuell körning" }), () => "Automatisk ifyllnad klar")}><Wand2 className="h-4 w-4 mr-1" />Kör automatisk ifyllnad</Button>
        <Button size="sm" variant="outline" disabled={busy || (field !== "" && !aiFields.includes(field))} onClick={() => call(() => supabase.functions.invoke("product-completion-suggest", { body: { field: field || null, category: category || null } }), d => `${(d as { count?: number })?.count ?? 0} AI-förslag hämtade`)}><Sparkles className="h-4 w-4 mr-1" />Hämta AI-förslag</Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setField("")} className={`rounded-md border px-3 min-h-11 text-sm ${field === "" ? "bg-primary text-primary-foreground" : ""}`}>Alla fält · {queue.length}</button>
        {Object.entries(COMPLETION_FIELD_LABELS).filter(([k]) => perField[k]).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setField(k)} className={`rounded-md border px-3 min-h-11 text-sm ${field === k ? "bg-primary text-primary-foreground" : ""}`}>{l} · {perField[k]}</button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <select aria-label="Varugrupp" className="min-h-11 rounded-md border bg-background px-3 text-sm" value={category} onChange={e => setCategory(e.target.value)}>
          <option value="">Alla varugrupper</option>{categories.map(c => <option key={c}>{c}</option>)}
        </select>
        <Input className="min-h-11 max-w-xs" placeholder="Sök produkt eller artikelnummer" value={search} onChange={e => setSearch(e.target.value)} />
        {withSuggestion.length > 0 && field && (
          <Button size="sm" variant="secondary" className="min-h-11" disabled={busy} onClick={() => decide(withSuggestion.map(q => q.id), "godkann")}>
            Godkänn alla {withSuggestion.length} förslag för {COMPLETION_FIELD_LABELS[field]}{category ? ` i ${category}` : ""}
          </Button>
        )}
      </div>

      {data.isLoading ? <p className="text-sm text-muted-foreground">Läser…</p> : filtered.length === 0 ? <p className="text-sm text-muted-foreground">Inget kvar att godkänna här.</p> : (
        <ul className="space-y-2">
          {filtered.slice(0, limit).map(q => {
            const p = products.get(q.product_id);
            const isEdit = editing === q.id;
            return (
              <li key={q.id} data-testid="completion-row" className="rounded-lg border p-3 space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <div className="min-w-0 break-words"><span className="font-medium">{p?.name ?? "Okänd produkt"}</span> <span className="font-mono text-xs text-muted-foreground">{p?.sku}</span></div>
                  <span className="text-xs text-muted-foreground">{p?.category}</span>
                </div>
                <div className="text-sm"><span className="text-muted-foreground">Saknas: </span>{COMPLETION_FIELD_LABELS[q.field] ?? q.field}</div>
                {q.suggestion != null && q.field !== "allergens" && (
                  <div className="text-sm break-words"><Badge variant="outline" className="mr-2">Förslag{q.suggestion_source ? ` · ${q.suggestion_source}` : ""}</Badge><span className="font-mono">{fmtValue(q.field, q.suggestion)}</span>{q.suggestion_note && <span className="block text-xs text-muted-foreground">{q.suggestion_note}</span>}</div>
                )}
                {isEdit && (q.field === "allergens" ? (
                  <div className="grid grid-cols-2 gap-1">{ALLERGENS.map(a => <label key={a.key} className="flex min-h-11 items-center gap-2 text-sm"><Checkbox checked={draftAllergens.includes(a.key)} onCheckedChange={v => setDraftAllergens(o => v ? [...o, a.key] : o.filter(k => k !== a.key))} />{a.label}</label>)}<p className="col-span-2 text-xs text-muted-foreground">Inget ikryssat betyder att produkten saknar allergener. Sparat räknas som kontrollerat.</p></div>
                ) : (
                  <Input aria-label={`Nytt värde för ${COMPLETION_FIELD_LABELS[q.field]}`} className="min-h-11" inputMode={NUMERIC.has(q.field) ? "decimal" : undefined} value={draft} onChange={e => setDraft(e.target.value)} autoFocus />
                ))}
                <div className="flex flex-wrap gap-2">
                  {isEdit ? (<>
                    <Button size="sm" className="min-h-11" disabled={busy} onClick={() => saveEdit(q)}><Check className="h-4 w-4 mr-1" />Spara</Button>
                    <Button size="sm" variant="ghost" className="min-h-11" onClick={() => setEditing(null)}>Avbryt</Button>
                  </>) : (<>
                    {q.suggestion != null && q.field !== "allergens" && <Button size="sm" className="min-h-11" disabled={busy} onClick={() => decide([q.id], "godkann")}><Check className="h-4 w-4 mr-1" />Godkänn</Button>}
                    <Button size="sm" variant="outline" className="min-h-11" onClick={() => { setEditing(q.id); setDraft(q.suggestion != null ? fmtValue(q.field, q.suggestion) : ""); setDraftAllergens([]); }}><Pencil className="h-4 w-4 mr-1" />{q.field === "allergens" ? "Bekräfta allergener" : "Ändra"}</Button>
                    <Button size="sm" variant="ghost" className="min-h-11" disabled={busy} onClick={() => decide([q.id], "hoppa")}><SkipForward className="h-4 w-4 mr-1" />Hoppa över</Button>
                  </>)}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {filtered.length > limit && <Button variant="outline" className="min-h-11" onClick={() => setLimit(l => l + 100)}>Visa fler ({filtered.length - limit} kvar)</Button>}

      <section className="space-y-2 pt-4">
        <h2 className="font-semibold">Automatiska körningar</h2>
        {(data.data?.runs ?? []).map(r => {
          const summary = r.summary && typeof r.summary === "object" && !Array.isArray(r.summary) ? Object.entries(r.summary) : [];
          const total = summary.reduce((s, [, v]) => s + Number(v), 0);
          return (
            <div key={r.id} className="rounded-lg border p-3 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><span className="font-medium">{r.label ?? "Körning"}</span> <span className="text-xs text-muted-foreground">{fmtTime(r.started_at)} · {total} fält</span></div>
                {r.undone_at ? <Badge variant="secondary">Ångrad {fmtTime(r.undone_at)}</Badge> : total > 0 && (
                  <Button size="sm" variant="outline" className="min-h-11" disabled={busy} onClick={() => { if (confirm("Ångra hela körningen? Fält som ändrats efteråt lämnas orörda.")) call(() => supabase.rpc("product_completion_undo", { p_run: r.id }), d => `Ångrat: ${(d as Record<string, number>)?.["återställda"] ?? 0} fält återställda`); }}><Undo2 className="h-4 w-4 mr-1" />Ångra körning</Button>
                )}
              </div>
              {summary.length > 0 && <ul className="text-xs text-muted-foreground">{summary.map(([k, v]) => <li key={k}>{k.replace(/^(\w+)/, m => COMPLETION_FIELD_LABELS[m] ?? m)}: {String(v)}</li>)}</ul>}
            </div>
          );
        })}
      </section>
    </div>
  );
}
