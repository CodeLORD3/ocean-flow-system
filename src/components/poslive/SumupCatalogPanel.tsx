import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileUp, Loader2, Tags } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { analyzeSnapshot, fetchSumupSnapshot, mergeSumupCatalog, parseSumupSnapshotCsv, readCatalogPages, snapshotFreshness, sumupRecordsToCsv, excludedCounts, sha256Hex, diffCatalog, downloadCsv, parseSumupCatalogFile, sumupCatalogFilename, validateSumupExport, type CatalogDiff, type CatalogDiffRow } from "@/lib/sumupCatalog";
import { useCatalogMapProduct, useCatalogMappingSearch, useSumupCatalog, useSumupCatalogProfiles, useSaveCatalogAudit, useSumupCatalogAudits, useCatalogCategoryCounts, useSetCatalogCategory, useIsCatalogAdmin } from "@/hooks/useSumupCatalog";

const money = (n: number | null | undefined, currency: string) => n == null ? "—" : `${n.toLocaleString("sv-SE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
const KIND_LABEL: Record<string, string> = { ok: "Stämmer", pris: "Prisavvikelse", moms: "Momsavvikelse", enhet: "Enhetsavvikelse", saknas_i_kassan: "Saknas i SumUp", saknas_i_erp: "Okänd SKU i SumUp", saknar_sku: "Utan SKU i SumUp", utanfor_export: "Känd SKU, utesluten ur exporten", utanfor_kassasortiment: "Utanför kassasortimentet" };
const errorMessage = (error: unknown) => error instanceof Error ? error.message : "Ett fel inträffade.";

export function SumupCatalogPanel() {
  const fileRef = useRef<HTMLInputElement>(null);
  const snapRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const [merchantCode, setMerchantCode] = useState(() => new URLSearchParams(window.location.search).get("profil") ?? "");
  const [diff, setDiff] = useState<(CatalogDiff & { filename: string; merchantCode: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [priceLimit, setPriceLimit] = useState(40);
  const [problemLimit, setProblemLimit] = useState(40);
  const [mapTarget, setMapTarget] = useState<CatalogDiffRow | null>(null);
  const [term, setTerm] = useState("");
  const { data: profiles = [], isLoading: profilesLoading, error: profilesError } = useSumupCatalogProfiles();
  const profile = profiles.find(p => p.merchant_code === merchantCode) ?? profiles[0];
  const { data: catalog, isLoading, error: catalogError } = useSumupCatalog(profile);
  const { data: audits = [], error: auditError } = useSumupCatalogAudits(profile?.merchant_code);
  const saveAudit = useSaveCatalogAudit();
  const snapshot = useQuery({ queryKey: ["sumup-catalog-snapshot", profile?.merchant_code], enabled: !!profile, queryFn: () => fetchSumupSnapshot(supabase, profile!.merchant_code) });
  const mapProduct = useCatalogMapProduct();
  const { data: mappingProducts = [], error: mappingError } = useCatalogMappingSearch(term);
  const categoryCounts = useCatalogCategoryCounts();
  const setCategory = useSetCatalogCategory();
  const { data: isAdmin = false } = useIsCatalogAdmin();
  const rows = catalog?.rows ?? [];
  const currency = profile?.currency ?? "SEK";
  const excluded = catalog?.excluded ?? [];
  const missingPrices = excluded.filter(r => r.reason === "saknar_pris");
  const exportError = validateSumupExport(rows);
  const activeDiff = diff?.merchantCode === profile?.merchant_code ? diff : null;
  const problems = (activeDiff?.rows ?? []).filter(r => r.kind !== "ok");
  const categoryRows = (() => {
    const decided = new Map((catalog?.categories ?? []).map(c => [c.category, c.in_pos]));
    const names = new Set([...decided.keys(), ...Object.keys(categoryCounts.data ?? {})]);
    const all = [...rows, ...excluded];
    return [...names].sort((a, b) => a.localeCompare(b, "sv")).map(category => ({ category, in_pos: decided.get(category) ?? false, decided: decided.has(category),
      active: categoryCounts.data?.[category] ?? 0, priced: all.filter(r => r.category === category && r.price > 1 && (r as { reason?: string }).reason !== "inaktiv").length }));
  })();
  const vatCounts = rows.reduce<Record<string, number>>((counts, r) => { counts[r.vat_rate] = (counts[r.vat_rate] ?? 0) + 1; return counts; }, {});
  const onExport = () => {
    if (!profile || !catalog) return;
    let csv: string;
    let stats: ReturnType<typeof mergeSumupCatalog>["stats"];
    try {
      if (!snapshot.data) throw new Error("SumUps ögonblicksbild är inte inläst ännu.");
      const fresh = snapshotFreshness(snapshot.data.seenAt, snapshot.data.rows.length, new Date(), 120);
      if (!fresh.ok) throw new Error(`SumUps ögonblicksbild är äldre än 120 minuter (${new Date(fresh.snapshot_at).toLocaleString("sv-SE", { timeZone: profile.timezone })}). Läs in SumUps export först.`);
      const merged = mergeSumupCatalog(rows, snapshot.data.rows, catalog.knownSkus);
      stats = merged.stats; csv = sumupRecordsToCsv(merged.records); downloadCsv(sumupCatalogFilename(profile, catalog.date), csv);
    }
    catch (error) { toast({ title: "Exporten stoppades", description: errorMessage(error), variant: "destructive" }); return; }
    // Logged after the file is delivered; a failed log never blocks the download.
    void sha256Hex(csv).then(sha => supabase.rpc("sumup_catalog_log_panel_export", { _merchant_code: profile.merchant_code, _rows: rows.length - stats.excluded_duplicates.length + stats.hidden, _excluded: { ...excludedCounts(excluded), dubblett_i_sumup: stats.excluded_duplicates.length, streckkodskollision: stats.barcode_collisions.length, updates: stats.updates, creates: stats.creates, images_skipped_webp: stats.images_skipped_webp, images_skipped_other: stats.images_skipped_other, hidden: stats.hidden }, _file_sha256: sha }))
      .then(res => { if (res.error) throw res.error; })
      .catch(error => toast({ title: "Filen laddades ner men loggades inte", description: errorMessage(error), variant: "destructive" }));
  };
  const onSnapshot = async (file: File) => {
    if (!profile) return;
    setBusy(true);
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error("Filen är större än 5 MB.");
      const text = await file.text();
      const parsed = parseSumupSnapshotCsv(text);
      if (!parsed.ok) throw new Error(parsed.error);
      const active = await readCatalogPages<{ sku: string | null }>((a, b) => supabase.from("products").select("sku").eq("active", true).not("sku", "is", null).order("id").range(a, b));
      const a = analyzeSnapshot(parsed.rows, active.map(p => p.sku ?? ""));
      const { error } = await supabase.rpc("sumup_catalog_snapshot_replace_panel", { _merchant_code: profile.merchant_code, _rows: JSON.parse(JSON.stringify(parsed.rows)), _details: JSON.parse(JSON.stringify({ ...a, header_ok: true, filename: file.name })), _file_sha256: await sha256Hex(text) });
      if (error) throw error;
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["sumup-catalog-snapshot"] }), queryClient.invalidateQueries({ queryKey: ["sumup-catalog-runs"] })]);
      toast({ title: "SumUps export inläst", description: `${a.rows} rader · ${a.with_sku} med SKU · ${a.duplicate_skus.length} dubblett-SKU · ${a.unknown_skus_count} okända SKU` });
    } catch (error) { toast({ title: "Kunde inte läsa in SumUps export", description: errorMessage(error), variant: "destructive" }); }
    finally { setBusy(false); if (snapRef.current) snapRef.current.value = ""; }
  };
  const onUpload = async (file: File) => {
    if (!profile || !catalog) return;
    setBusy(true);
    try {
      const pos = await parseSumupCatalogFile(file);
      if (!pos.length) throw new Error("Filen innehåller inga artiklar.");
      const result = diffCatalog(rows, pos, catalog.knownSkus, catalog.outsidePosSkus);
      await saveAudit.mutateAsync({ profile, filename: file.name, diff: result });
      setDiff({ ...result, filename: file.name, merchantCode: profile.merchant_code });
      setProblemLimit(40);
      toast({ title: "Avstämningen sparad", description: `${result.matched} stämmer · ${result.priceDiff} pris · ${result.vatDiff} moms · ${result.unitDiff} enhet` });
    } catch (error) { toast({ title: "Kunde inte stämma av katalogen", description: errorMessage(error), variant: "destructive" }); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ""; }
  };
  return (
    <section className="min-w-0 space-y-4 border-t border-border py-6 text-sm" aria-label="Katalog SumUp">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-heading text-xl font-semibold"><Tags className="h-5 w-5 text-primary" />Katalog SumUp</h2>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={onExport} disabled={!catalog || !!catalogError || !!exportError || busy}><Download className="mr-2 h-4 w-4" />Ladda ner CSV</Button>
          <Button size="sm" variant="outline" disabled={!catalog || !!catalogError || busy || !!exportError} onClick={() => fileRef.current?.click()}>
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileUp className="mr-2 h-4 w-4" />}Stäm av SumUp-fil
          </Button>
          <Button size="sm" variant="outline" disabled={!profile || busy} onClick={() => snapRef.current?.click()}><FileUp className="mr-2 h-4 w-4" />Läs in SumUps export</Button>
          <input ref={snapRef} type="file" accept=".csv" className="hidden" aria-label="SumUps produktexport som ögonblicksbild" onChange={e => { const file = e.target.files?.[0]; if (file) void onSnapshot(file); }} />
          <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" aria-label="SumUp-exportfil" onChange={e => { const file = e.target.files?.[0]; if (file) void onUpload(file); }} />
        </div>
      </div>
      <Select value={profile?.merchant_code ?? ""} disabled={busy || mapProduct.isPending} onValueChange={code => { setMerchantCode(code); setDiff(null); setMapTarget(null); setTerm(""); setPriceLimit(40); }}>
        <SelectTrigger className="h-auto mob:h-auto min-h-10 w-full text-left [&>span]:line-clamp-none [&>span]:whitespace-normal [&>span]:break-words" aria-label="SumUp-profil"><SelectValue placeholder="Välj SumUp-profil" /></SelectTrigger>
        <SelectContent>{profiles.map(p => <SelectItem key={p.merchant_code} value={p.merchant_code} className="whitespace-normal break-words">{p.store_name} · {p.legal_name} · {p.currency} · {p.merchant_code}</SelectItem>)}</SelectContent>
      </Select>
      {profile && <div className="flex flex-wrap gap-x-6 gap-y-1 text-muted-foreground"><span>{profile.legal_name}</span><span>{catalog?.listName ?? (isLoading ? "Hämtar prislista…" : "Ingen aktiv prislista")}</span><span>Publicerad: {catalog?.publishedAt ? new Date(catalog.publishedAt).toLocaleString("sv-SE", { timeZone: profile.timezone }) : "—"}</span></div>}
      {profile && <p className="break-words text-muted-foreground">SumUps ögonblicksbild: {snapshot.data?.seenAt ? <>{new Date(snapshot.data.seenAt).toLocaleString("sv-SE", { timeZone: profile.timezone })} · <span className="font-mono tabular-nums">{snapshot.data.rows.length}</span> rader</> : snapshot.isLoading ? "hämtar…" : "ingen inläst (alla rader skapas som nya)"}</p>}
      {(profilesError || catalogError || exportError || auditError) && <p role="alert" className="break-words text-destructive">{exportError ?? errorMessage(profilesError ?? catalogError ?? auditError)}</p>}
      {(isLoading || profilesLoading) && <p className="text-muted-foreground">Hämtar katalog…</p>}
      {!profilesLoading && !profiles.length && !profilesError && <p className="text-muted-foreground">Inga SumUp-profiler tillgängliga.</p>}
      {catalog && <>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[["Rader i exporten", rows.length], ["Kg-rader", rows.filter(r => r.unit === "kg").length], ["Med streckkod", rows.filter(r => /^\d{8}$|^\d{13}$/.test(r.barcode ?? "")).length], ["Uteslutna: saknar SKU", excluded.filter(r => r.reason === "saknar_sku").length], ["Uteslutna: platshållarpris", missingPrices.length], ["Uteslutna: inaktiva", excluded.filter(r => r.reason === "inaktiv").length], ["Uteslutna: kategori ej i kassan", excluded.filter(r => r.reason === "kategori_ej_kassa").length]].map(([label, count]) => <div key={label} className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="font-mono text-xl tabular-nums">{count}</dd></div>)}
        </dl>
        <div className="flex flex-wrap gap-2">{Object.entries(vatCounts).map(([rate, count]) => <Badge key={rate} variant="outline" className="font-mono tabular-nums">Moms {rate} %: {count}</Badge>)}</div>
        {!rows.length && <p className="text-muted-foreground">{catalog.listName}: 0 artiklar i exporten.</p>}
        <details><summary className="cursor-pointer font-medium">Saknar pris ({missingPrices.length})</summary>
          <div className="mt-3 divide-y divide-border">{missingPrices.slice(0, priceLimit).map(r => <div key={r.product_id} className="grid min-w-0 gap-1 py-3 sm:grid-cols-2">
            <div className="min-w-0 break-words"><div className="font-medium">{r.name}</div><div className="text-xs text-muted-foreground">{r.category} · <span className="font-mono">{r.sku} · {r.unit}</span></div></div>
            <div className="text-xs text-muted-foreground sm:text-right">Inköpspris/kg: <span className="font-mono tabular-nums">{money(r.day_price, currency)}</span><br />Butiksförslag: <span className="font-mono tabular-nums">{money(r.retail_suggested, currency)}</span></div>
          </div>)}</div>
          {missingPrices.length > priceLimit && <Button variant="ghost" size="sm" onClick={() => setPriceLimit(n => n + 40)}>Visa fler ({missingPrices.length - priceLimit})</Button>}
          {!missingPrices.length && <p className="py-3 text-muted-foreground">Inga platshållarpriser.</p>}
        </details>
        <details><summary className="cursor-pointer font-medium">Kategorier i kassan ({catalog.categories.filter(c => c.in_pos).length} av {categoryRows.length})</summary>
          {!isAdmin && <p className="py-2 text-xs text-muted-foreground">Bara administratörer kan ändra.</p>}
          <div className="mt-2 divide-y divide-border">{categoryRows.map(c => <div key={c.category} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div className="min-w-0 break-words"><div className="font-medium">{c.category}{!c.decided && <Badge variant="outline" className="ml-2">ej beslutad</Badge>}</div>
              <div className="text-xs text-muted-foreground">Aktiva produkter <span className="font-mono tabular-nums">{c.active}</span> · med pris i listan <span className="font-mono tabular-nums">{c.priced}</span></div></div>
            <label className="flex items-center gap-2 text-xs">I kassan<Switch aria-label={`I kassan: ${c.category}`} checked={c.in_pos} disabled={!isAdmin || setCategory.isPending} onCheckedChange={async v => {
              try { await setCategory.mutateAsync({ category: c.category, inPos: v }); } catch (error) { toast({ title: "Kunde inte ändra kategorin", description: errorMessage(error), variant: "destructive" }); }
            }} /></label>
          </div>)}</div>
        </details>
        {(["saknar_sku", "inaktiv", "kategori_ej_kassa"] as const).map(reason => <details key={reason}><summary className="cursor-pointer text-muted-foreground">{reason === "saknar_sku" ? "Saknar SKU" : reason === "inaktiv" ? "Inaktiva produkter" : "Kategori ej i kassan"} ({excluded.filter(r => r.reason === reason).length})</summary><div className="max-h-72 overflow-y-auto divide-y divide-border">{excluded.filter(r => r.reason === reason).map(r => <div key={r.product_id} className="break-words py-2">{r.name} · <span className="font-mono">{r.sku || "—"} · {r.unit}</span> · {r.category}</div>)}</div></details>)}
      </>}
      {activeDiff && <div className="space-y-3 border-t border-border pt-4">
        <h3 className="break-words font-medium">Avstämning: {activeDiff.filename}</h3>
        <div className="flex flex-wrap gap-2">{[["Stämmer", activeDiff.matched], ["Prisavvikelser", activeDiff.priceDiff], ["Momsavvikelser", activeDiff.vatDiff], ["Enhetsavvikelser", activeDiff.unitDiff], ["Saknas i SumUp", activeDiff.missingInPos], ["Okänd SKU", activeDiff.missingInErp], ["Utan SKU", activeDiff.missingSku], ["Utanför kassasortimentet", activeDiff.outsidePos]].map(([label, count]) => <Badge key={label} variant="outline" className="font-mono tabular-nums">{label}: {count}</Badge>)}</div>
        <div className="divide-y divide-border">{problems.slice(0, problemLimit).map((r, i) => <div key={`${r.sku}-${i}`} className="space-y-2 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><span className="min-w-0 break-words font-medium">{r.name || "Utan artikelnamn"} · <span className="font-mono">{r.sku || "Utan SKU"}</span></span><span className="text-xs text-warning">{(r.issues?.length ? r.issues : [r.kind]).map(k => KIND_LABEL[k]).join(" · ")}</span></div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs tabular-nums text-muted-foreground"><span>Pris: {money(r.erp_price, currency)} → {money(r.pos_price, currency)}</span>{r.issues?.includes("moms") && <span>Moms: {r.erp_vat} % → {r.pos_vat ?? "—"} %</span>}{r.issues?.includes("enhet") && <span>Enhet: {r.erp_unit || "st"} → {r.pos_unit || "st"}</span>}</div>
          {(r.kind === "saknas_i_erp" || r.kind === "saknar_sku") && <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => { setMapTarget(r); setTerm(""); }}>Koppla produkt</Button><Button asChild size="sm" variant="ghost"><a href="https://me.sumup.com" target="_blank" rel="noopener noreferrer">Öppna SumUp</a></Button></div>}
        </div>)}</div>
        {problems.length > problemLimit && <Button size="sm" variant="ghost" onClick={() => setProblemLimit(n => n + 40)}>Visa fler ({problems.length - problemLimit})</Button>}
        {!problems.length && <p className="text-success">Katalogerna stämmer.</p>}
      </div>}
      {mapTarget && profile && <div className="space-y-2 border-t border-border pt-4">
        <h3 className="break-words font-medium">Koppla: {mapTarget.name}</h3><Input aria-label="Sök produkt att koppla" placeholder="Sök SKU eller produktnamn" value={term} onChange={e => setTerm(e.target.value)} />
        {mappingError && <p role="alert" className="text-destructive">{errorMessage(mappingError)}</p>}
        {mappingProducts.map(p => <Button key={p.id} variant="ghost" disabled={mapProduct.isPending} className="h-auto w-full justify-between gap-2 whitespace-normal text-left" onClick={async () => {
          try { await mapProduct.mutateAsync({ merchantCode: profile.merchant_code, name: mapTarget.name, sku: mapTarget.sku ?? null, productId: p.id, unit: p.unit }); setMapTarget(null); setTerm(""); toast({ title: "Produktkopplingen sparad", description: `SumUp-artikelns SKU behöver vara ${p.sku} för SKU-avstämningen.` }); }
          catch (error) { toast({ title: "Kunde inte koppla artikeln", description: errorMessage(error), variant: "destructive" }); }
        }}><span className="break-words">{p.name}</span><span className="font-mono">{p.sku}</span></Button>)}
        <Button size="sm" variant="outline" onClick={() => { setMapTarget(null); setTerm(""); }}>Avbryt</Button>
      </div>}
      {!!audits.length && <div className="space-y-3 border-t border-border pt-4"><h3 className="font-medium">Tidigare avstämningar</h3>{audits.map(a => <div key={a.id} className="min-w-0 space-y-1 text-xs text-muted-foreground"><div className="break-words">{a.source_filename}</div><div className="font-mono tabular-nums">{new Date(a.created_at).toLocaleString("sv-SE", { timeZone: profile?.timezone })}</div><div className="break-words font-mono tabular-nums">{a.matched_count} stämmer · {a.price_diff_count} pris · {a.vat_diff_count} moms · {a.unit_diff_count} enhet · {a.missing_sku_count} utan SKU · {a.missing_in_pos_count} saknas i SumUp · {a.missing_in_erp_count} okända SKU</div></div>)}</div>}
    </section>
  );
}
