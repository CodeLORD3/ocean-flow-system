import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, History, Upload, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { DeclarationEditor } from "./DeclarationEditor";
import { declarationCounts, missingDeclarations, parseDeclarationCsv, readDeclarations, SOURCE_LABELS, type Declaration, type DeclarationDiff } from "@/lib/productDeclarations";
import type { Json } from "@/integrations/supabase/types";
const FIELD_LABELS: Record<string,string> = { ingredients_text: "Ingrediensförteckning", ingredients_source: "Källa", allergens: "Allergener", may_contain: "Spårmärkning", sub_ingredients_missing: "Underingredienser saknas", declaration_not_required: "Ingen deklaration krävs", ingredients_checked_at: "Kontrollerad" };

export default function ContentDeclarations({ onBack }: { onBack: () => void }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({ queryKey: ["product-declarations"], queryFn: readDeclarations });
  const rows = query.data ?? [];
  const [filter, setFilter] = useState("saknas");
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [edit, setEdit] = useState<Declaration | null>(null);
  const [logProduct, setLogProduct] = useState<Declaration | null>(null);
  const [diff, setDiff] = useState<DeclarationDiff[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const refresh = () => { qc.invalidateQueries({ queryKey: ["product-declarations"] }); qc.invalidateQueries({ queryKey: ["products"] }); setEdit(null); };
  const counts = declarationCounts(rows);
  const filtered = useMemo(() => (filter === "saknas" ? missingDeclarations(rows) : rows.filter(p => p.active && (filter !== "undantagna" || p.declaration_not_required)))
    .filter(p => (!category || p.category === category) && `${p.name} ${p.sku}`.toLocaleLowerCase("sv").includes(search.toLocaleLowerCase("sv"))), [rows, filter, category, search]);
  const groups = [...new Set(filtered.map(p => p.category || "Utan kategori"))].sort((a,b) => a.localeCompare(b,"sv"));
  const logs = useQuery({ queryKey: ["declaration-log", logProduct?.id], enabled: Boolean(logProduct?.id), queryFn: async () => {
    if (!logProduct?.id) return [];
    const { data, error: failure } = await supabase.from("product_declaration_changes").select("*").eq("product_id", logProduct.id).order("changed_at", { ascending: false }).limit(100);
    if (failure) throw failure;
    const ids = [...new Set((data ?? []).flatMap(d => d.changed_by ? [d.changed_by] : []))];
    const { data: names } = ids.length ? await supabase.from("staff").select("user_id,first_name,last_name").in("user_id", ids) : { data: [] };
    return (data ?? []).map(d => ({ ...d, actor: names?.find(n => n.user_id === d.changed_by) }));
  }});
  const upload = async (f: File) => {
    setError("");
    try { setDiff(parseDeclarationCsv(await f.text(), rows)); } catch (e) { setError(e instanceof Error ? e.message : "Filen gick inte att läsa."); }
    if (file.current) file.current.value = "";
  };
  const importRows = async () => {
    if (!diff) return;
    setBusy(true); setError("");
    try {
      const importing = diff.filter(d => d.status === "importeras").map(d => d.row);
      let count = 0;
      for (let i=0; i<importing.length; i+=200) {
        const { data, error: failure } = await supabase.rpc("import_product_declarations", { p_rows: importing.slice(i,i+200) as unknown as Json });
        if (failure) throw failure;
        count += Array.isArray(data) ? data.filter(r => r && typeof r === "object" && "status" in r && r.status === "importerad").length : 0;
      }
      toast({ title: `${count} deklarationer importerade`, description: "Befintliga förteckningar och övriga produkter är bevarade." });
      setDiff(null); refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Importen misslyckades."); }
    finally { setBusy(false); }
  };
  const exemptSelected = async () => {
    if (!selected.size || !window.confirm(`Markera ${selected.size} valda produkter som råa, oförpackade varor utan deklarationskrav?`)) return;
    setBusy(true);
    try {
      const { error: failure } = await supabase.from("products").update({ declaration_not_required: true }).in("id", [...selected]);
      if (failure) throw failure;
      setSelected(new Set()); refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Kunde inte spara."); }
    finally { setBusy(false); }
  };
  return <div className="p-4 md:p-6 space-y-5 min-w-0">
    <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><Button variant="ghost" size="icon" onClick={onBack} aria-label="Till produktregistret"><ArrowLeft className="h-5 w-5" /></Button><h1 className="text-xl font-heading font-semibold">Innehållsdeklaration</h1></div><Button variant="outline" onClick={() => file.current?.click()} disabled={query.isLoading}><Upload className="mr-2 h-4 w-4" />Importera CSV</Button><input type="file" accept=".csv,text/csv" ref={file} className="hidden" onChange={e => { const f=e.target.files?.[0]; if(f) void upload(f); }} /></div>
    <div className="flex flex-wrap gap-2" aria-label="Antal saknade per kategori">{counts.map(([cat,n]) => <Button key={cat} variant={category===cat ? "secondary" : "outline"} className="h-auto min-h-11 whitespace-normal text-left" onClick={() => setCategory(category===cat ? "" : cat)}>{cat}<span className="ml-2 font-mono tabular-nums">{n}</span></Button>)}</div>
    <div className="flex flex-wrap items-center gap-2">{[["saknas","Saknas"],["alla","Alla aktiva"],["undantagna","Ingen deklaration krävs"]].map(([id,label]) => <Button variant={filter===id ? "secondary" : "ghost"} key={id} onClick={() => {setFilter(id); setSelected(new Set());}}>{label}</Button>)}<Input aria-label="Sök produkt" placeholder="Namn eller artikelnummer" value={search} onChange={e => setSearch(e.target.value)} className="w-full sm:w-64" />{category && <Button variant="ghost" onClick={() => setCategory("")}>Alla kategorier</Button>}</div>
    {selected.size>0 && <div className="flex flex-wrap items-center gap-3"><span className="font-mono tabular-nums">{selected.size} valda</span><Button variant="outline" disabled={busy} onClick={exemptSelected}><Check className="h-4 w-4 mr-2" />Ingen deklaration krävs</Button><Button variant="ghost" onClick={() => setSelected(new Set())}>Avmarkera</Button></div>}
    {(error || query.isError) && <p role="alert" className="text-destructive">{error || (query.error as Error).message}</p>}
    {query.isLoading ? <p role="status">Hämtar produkter …</p> : !filtered.length ? <p className="text-muted-foreground">Inga produkter i urvalet.</p> : groups.map(cat => <section key={cat} className="space-y-2"><h2 className="text-lg font-semibold">{cat} <span className="font-mono tabular-nums text-muted-foreground">({filtered.filter(p => (p.category || "Utan kategori")===cat).length})</span></h2>{filtered.filter(p => (p.category || "Utan kategori")===cat).map(p => <article className="border rounded-md p-3 min-w-0 space-y-2" key={p.id}>
      <div className="flex items-start justify-between gap-3"><div className="flex items-start gap-3 min-w-0"><Checkbox aria-label={`Markera ${p.name}`} checked={Boolean(p.id && selected.has(p.id))} onCheckedChange={v => {if(!p.id)return; const id=p.id; setSelected(old => { const next=new Set(old); if(v) next.add(id); else next.delete(id); return next; });}} /><div className="min-w-0"><h3 className="font-semibold break-words">{p.name}</h3><span className="font-mono text-xs break-all">{p.sku}</span></div></div><div className="flex shrink-0 gap-1"><Button size="icon" variant="ghost" aria-label={`Redigera ${p.name}`} onClick={() => setEdit(p)}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="ghost" aria-label={`Ändringslogg ${p.name}`} onClick={() => setLogProduct(p)}><History className="h-4 w-4" /></Button></div></div>
      <p className="text-sm break-words">{p.ingredients_text || "Ingrediensförteckning saknas"}</p><div className="flex flex-wrap gap-2 text-sm"><Badge variant="outline">{SOURCE_LABELS[p.effective_source ?? ""] ?? "Ingen källa"}</Badge>{p.sub_ingredients_missing && <span className="text-warning">Underingredienser saknas</span>}{p.declaration_not_required && <span>Ingen deklaration krävs</span>}{p.ingredients_checked_at && <span>Kontrollerad {new Date(p.ingredients_checked_at).toLocaleDateString("sv-SE")}</span>}</div>
    </article>)}</section>)}
    <Dialog open={Boolean(edit)} onOpenChange={v => {if(!v)setEdit(null);}}><DialogContent className="max-h-[90vh] supports-[height:100dvh]:max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{edit?.name}</DialogTitle></DialogHeader>{edit && <DeclarationEditor key={edit.id} product={edit} onSaved={refresh} />}</DialogContent></Dialog>
    <Dialog open={Boolean(logProduct)} onOpenChange={v => {if(!v)setLogProduct(null);}}><DialogContent className="max-h-[90vh] supports-[height:100dvh]:max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Ändringslogg: {logProduct?.name}</DialogTitle></DialogHeader>{logs.isLoading ? <p>Hämtar logg …</p> : logs.isError ? <p role="alert">Loggen kunde inte hämtas.</p> : !logs.data?.length ? <p>Inga ändringar registrerade.</p> : logs.data.map(l => <div key={l.id} className="border-b pb-3 text-sm space-y-1 break-words"><strong>{FIELD_LABELS[l.field] || l.field}</strong><p>Före: {JSON.stringify(l.old_value)}</p><p>Efter: {JSON.stringify(l.new_value)}</p><p>{SOURCE_LABELS[l.source] || l.source} · {l.changed_by_name || (l.actor ? `${l.actor.first_name} ${l.actor.last_name}` : l.changed_by ? "Inloggat konto: " + l.changed_by : "Systemimport")} · {new Date(l.changed_at).toLocaleString("sv-SE")}</p></div>)}</DialogContent></Dialog>
    <Dialog open={Boolean(diff)} onOpenChange={v => {if(!v&&!busy)setDiff(null);}}><DialogContent className="max-w-3xl max-h-[90vh] supports-[height:100dvh]:max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Förhandsgranskning av CSV</DialogTitle></DialogHeader><p className="text-sm">{diff?.filter(d=>d.status==="importeras").length} importeras · {diff?.filter(d=>d.status==="bevarad").length} bevaras · {diff?.filter(d=>["saknas","fel"].includes(d.status)).length} avvisas</p>{diff?.map((d,i) => <div key={i} className="border-b pb-3 text-sm break-words space-y-1"><strong className="font-mono">{d.row.sku}</strong> <Badge variant="outline">{d.status}</Badge><p>Före: {d.before || "Saknas"}</p><p>Filens förslag: {d.row.ingredients_text}</p><p>Allergener: {d.row.allergens.join(", ") || "Inga angivna"} · Källa: {SOURCE_LABELS[d.row.ingredients_source] || d.row.ingredients_source}</p>{d.status==="bevarad" && <p className="text-success">Befintlig förteckning skrivs inte över.</p>}{d.status==="saknas" && <p className="text-destructive">Artikelnumret finns inte i produktregistret.</p>}{d.error && <p className="text-destructive">{d.error}</p>}</div>)}{error && <p role="alert" className="text-destructive">{error}</p>}<Button onClick={importRows} disabled={busy || !diff?.some(d=>d.status==="importeras")}>{busy ? "Importerar …" : "Importera tomma förteckningar"}</Button></DialogContent></Dialog>
  </div>;
}