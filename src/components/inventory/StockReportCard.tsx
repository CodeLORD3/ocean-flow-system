import { useMemo, useState } from "react";
import {
  Boxes,
  Check,
  CheckCircle2,
  History,
  Loader2,
  Plus,
  Printer,
  Search,
  Trash2,
  Undo2,
} from "lucide-react";
import { generateStockCountSheetPdf } from "@/lib/stockCountSheetPdf";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useProducts } from "@/hooks/useProducts";
import { useIsMobile } from "@/hooks/use-mobile";
import { useStaffAuth } from "@/contexts/StaffAuthContext";
import {
  useAddStockReportLine,
  useAllowedReportProducts,
  useRemoveStockReportLine,
  useReopenStockReport,
  useStockReportArchive,
  useStockReportLines,
  useSubmitStockReport,
  useTodayStockReport,
  todayStockholm,
  type StockReportLine,
} from "@/hooks/useStockReport";

const fmtQty = (n: number) => {
  const rounded = Math.round(n * 10) / 10;
  return rounded.toLocaleString("sv-SE", { maximumFractionDigits: 1 });
};

const unitLabel = (unit: string | null | undefined) => {
  const u = (unit || "kg").toLowerCase();
  if (u === "st" || u === "styck" || u === "piece") return "st";
  return unit || "kg";
};

const isPieces = (unit: string | null | undefined) => unitLabel(unit) === "st";

function groupByCategory(lines: StockReportLine[]) {
  const map = new Map<string, StockReportLine[]>();
  for (const l of lines) {
    const key = l.category || "Övrigt";
    map.set(key, [...(map.get(key) || []), l]);
  }
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], "sv"))
    .map(([category, rows]) => ({
      category,
      rows: rows.slice().sort((a, b) => a.product_name.localeCompare(b.product_name, "sv")),
    }));
}

function ArchiveDetail({ sheetId }: { sheetId: string }) {
  const { data: lines = [], isLoading } = useStockReportLines(sheetId);
  if (isLoading) {
    return (
      <div className="flex items-center gap-2 p-3 text-xs text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Laddar…
      </div>
    );
  }
  if (!lines.length) {
    return <p className="p-3 text-xs text-muted-foreground">Inga produkter i rapporten.</p>;
  }
  return (
    <div className="space-y-2 p-3">
      {groupByCategory(lines).map((g) => (
        <div key={g.category}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {g.category}
          </p>
          {g.rows.map((l) => (
            <div key={l.id} className="flex items-center justify-between border-b border-border/30 py-1 text-xs last:border-0">
              <span className="truncate pr-2">{l.product_name}</span>
              <span className="shrink-0 font-medium tabular-nums">
                {fmtQty(l.counted_qty_kg)} {unitLabel(l.unit)}
              </span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * Daglig lagerrapport för en butik: sök produkt, ange mängd, bekräfta.
 * Raderna grupperas per kategori och låses när rapporten skickas in.
 */
export function StockReportCard({
  storeId,
  storeName,
  compact = false,
}: {
  storeId: string;
  storeName?: string | null;
  compact?: boolean;
}) {
  const { data: products = [] } = useProducts();
  const { data: report, isLoading } = useTodayStockReport(storeId);
  const { staff } = useStaffAuth();
  const addLine = useAddStockReportLine();
  const removeLine = useRemoveStockReportLine();
  const submit = useSubmitStockReport();
  const reopen = useReopenStockReport();
  const { data: archive = [] } = useStockReportArchive(storeId);

  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<any | null>(null);
  const [qty, setQty] = useState("");
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const isMobile = useIsMobile();
  const [openSheet, setOpenSheet] = useState<any | null>(null);

  const lines = report?.lines ?? [];
  const submitted = report?.status === "godkand";
  const addedIds = useMemo(() => new Set(lines.map((l) => l.product_id)), [lines]);

  const allowed = useAllowedReportProducts(storeId);
  const restricted = allowed.data?.restricted ?? false;
  const allowedIds = allowed.data?.ids;

  const hits = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q.length < 1) return [];
    return products.filter(
      (p: any) =>
        p.name?.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q),
    );
  }, [products, search]);

  // Efter den första rapporten kan bara varor som redan fanns i lagret eller
  // kommit in via en godkänd inleverans lagerföras.
  const matches = useMemo(
    () =>
      (restricted && allowedIds ? hits.filter((p: any) => allowedIds.has(p.id)) : hits).slice(0, 8),
    [hits, restricted, allowedIds],
  );
  const blockedCount = restricted && allowedIds ? hits.length - matches.length : 0;

  const staffName = staff ? `${staff.first_name} ${staff.last_name}`.trim() : "Butiksansvarig";

  const handleAdd = async () => {
    if (!selected) return;
    const n = Number(String(qty).replace(",", "."));
    if (!Number.isFinite(n) || n <= 0) {
      toast.error("Ange en mängd större än 0");
      return;
    }
    try {
      await addLine.mutateAsync({
        storeId,
        openedBy: staffName,
        product: selected,
        quantity: n,
      });
      toast.success(`${selected.name} — ${fmtQty(n)} ${unitLabel(selected.unit)}`);
      setSelected(null);
      setQty("");
      setSearch("");
    } catch (e: any) {
      toast.error(e?.message ?? "Kunde inte lägga till produkten");
    }
  };

  const handleSubmit = async () => {
    if (!report) return;
    try {
      const res = await submit.mutateAsync({ sheetId: report.id, closedBy: staffName });
      toast.success(
        `Inventeringsrapporten är inskickad — butikens lager är uppdaterat med ${res?.reportedCount ?? 0} produkter`,
      );
    } catch (e: any) {
      toast.error(e?.message ?? "Kunde inte skicka in rapporten");
    }
  };

  const totalQty = lines.reduce((s, l) => s + l.counted_qty_kg, 0);
  const kgTotal = lines.filter((l) => !isPieces(l.unit)).reduce((s, l) => s + l.counted_qty_kg, 0);
  const pcsTotal = lines.filter((l) => isPieces(l.unit)).reduce((s, l) => s + l.counted_qty_kg, 0);

  const searchBlock = !submitted ? (
    <div className="space-y-2">
      {selected ? (
        <div className="space-y-2 rounded-md border border-primary/40 bg-primary/5 p-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{selected.name}</p>
            <p className="text-[10px] text-muted-foreground">
              {selected.category || "Övrigt"} · anges i {unitLabel(selected.unit)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Input
              autoFocus
              inputMode="decimal"
              value={qty}
              onChange={(e) => setQty(e.target.value.replace(/[^0-9.,]/g, ""))}
              onKeyDown={(e) => e.key === "Enter" && handleAdd()}
              placeholder="0"
              className="h-12 w-24 text-center text-lg tabular-nums"
            />
            <span className="text-xs text-muted-foreground">{unitLabel(selected.unit)}</span>
            <Button className="h-12 flex-1" onClick={handleAdd} disabled={addLine.isPending}>
              {addLine.isPending ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Check className="mr-1 h-4 w-4" />
              )}
              Bekräfta
            </Button>
            <Button
              variant="ghost"
              className="h-12"
              onClick={() => {
                setSelected(null);
                setQty("");
              }}
            >
              Avbryt
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-1">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Sök produkt…"
              className="h-12 pl-8 text-base"
            />
          </div>
          {matches.length > 0 && (
            <div className="max-h-64 overflow-auto rounded-md border border-border bg-card">
              {matches.map((p: any) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelected(p);
                    setQty("");
                  }}
                  className="flex w-full items-center justify-between gap-2 border-b border-border/40 px-3 py-3 text-left last:border-0 hover:bg-accent/50"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{p.name}</span>
                    <span className="block truncate text-[10px] text-muted-foreground">
                      {p.category || "Övrigt"} · {unitLabel(p.unit)}
                    </span>
                  </span>
                  {addedIds.has(p.id) ? (
                    <Badge variant="secondary" className="shrink-0 text-[10px]">
                      Tillagd
                    </Badge>
                  ) : (
                    <Plus className="h-4 w-4 shrink-0 text-primary" />
                  )}
                </button>
              ))}
            </div>
          )}
          {blockedCount > 0 && (
            <p className="text-[11px] text-muted-foreground">
              {blockedCount} vara(or) döljs: de fanns inte i förra inventeringsrapporten och har inte
              kommit in via en godkänd inleverans.
            </p>
          )}
          {restricted && search.trim().length > 0 && matches.length === 0 && (
            <p className="rounded-md border border-dashed border-border p-3 text-[11px] text-muted-foreground">
              Ingen träff bland de varor som finns i butiken. Bara varor från förra inventeringsrapporten
              eller från en godkänd inleverans kan lagerföras.
            </p>
          )}
        </div>
      )}
      {restricted && (
        <p className="text-[11px] text-muted-foreground">
          Sökningen visar bara varor som fanns i förra inventeringsrapporten eller kommit in via en
          godkänd inleverans.
        </p>
      )}
    </div>
  ) : null;

  const listBlock =
    lines.length === 0 ? (
      <p className="rounded-md border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
        Inga produkter tillagda än.
      </p>
    ) : (
      <div className={cn("space-y-2", compact && !isMobile && "max-h-72 overflow-auto pr-1")}>
        {groupByCategory(lines).map((g) => (
          <div key={g.category}>
            <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              {g.category}
            </p>
            {g.rows.map((l) => (
              <div
                key={l.id}
                className="flex items-center gap-2 border-b border-border/30 py-2 last:border-0"
              >
                <span className="min-w-0 flex-1 truncate text-sm">{l.product_name}</span>
                <span className="shrink-0 text-sm font-semibold tabular-nums">
                  {fmtQty(l.counted_qty_kg)} {unitLabel(l.unit)}
                </span>
                {!submitted && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                    aria-label={`Ta bort ${l.product_name}`}
                    onClick={() => removeLine.mutate({ lineId: l.id, sheetId: report!.id })}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
    );

  const totalsText = (
    <>
      {lines.length} produkter ·{" "}
      <span className="font-medium text-foreground tabular-nums">
        {kgTotal > 0 && `${fmtQty(kgTotal)} kg`}
        {kgTotal > 0 && pcsTotal > 0 && " · "}
        {pcsTotal > 0 && `${fmtQty(pcsTotal)} st`}
        {kgTotal === 0 && pcsTotal === 0 && fmtQty(totalQty)}
      </span>
    </>
  );

  const footerBlock =
    lines.length > 0 ? (
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
        <p className="text-[11px] text-muted-foreground">{totalsText}</p>
        {submitted ? (
          <Button
            variant="outline"
            size="sm"
            className="h-9"
            onClick={() => reopen.mutate(report!.id)}
            disabled={reopen.isPending}
          >
            <Undo2 className="mr-1 h-3.5 w-3.5" /> Öppna igen
          </Button>
        ) : (
          <Button
            className="h-11 flex-1 bg-emerald-600 hover:bg-emerald-700 sm:flex-none"
            onClick={handleSubmit}
            disabled={submit.isPending}
          >
            {submit.isPending ? (
              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
            ) : (
              <Check className="mr-1 h-4 w-4" />
            )}
            Skicka in
          </Button>
        )}
      </div>
    ) : null;

  const archiveDialog = (
    <Dialog open={archiveOpen} onOpenChange={setArchiveOpen}>
      <DialogContent className="max-h-[85vh] overflow-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Tidigare inventeringsrapporter</DialogTitle>
        </DialogHeader>
        {archive.length === 0 ? (
          <p className="text-sm text-muted-foreground">Inga tidigare rapporter än.</p>
        ) : (
          <div className="space-y-1">
            {archive.map((s: any) => (
              <div key={s.id} className="rounded-md border border-border">
                <button
                  type="button"
                  onClick={() => setOpenSheet(openSheet?.id === s.id ? null : s)}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-accent/50"
                >
                  <span className="text-xs font-medium">{s.sheet_date}</span>
                  <span className="flex items-center gap-2 text-[10px] text-muted-foreground">
                    {s.line_count} produkter
                    {s.status === "godkand" ? (
                      <Badge className="bg-emerald-600 text-[10px] hover:bg-emerald-600">
                        Inskickad
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-[10px]">
                        Utkast
                      </Badge>
                    )}
                  </span>
                </button>
                {openSheet?.id === s.id && <ArchiveDetail sheetId={s.id} />}
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );

  const handlePrintSheet = () => {
    if (!products.length) {
      toast.error("Inga produkter att skriva ut ännu");
      return;
    }
    generateStockCountSheetPdf(
      products.map((p: any) => ({ name: p.name, unit: p.unit, category: p.category })),
      { storeName, date: todayStockholm() },
    );
    toast.success("Räknebladet laddas ner");
  };

  const headerBlock = (
    <CardHeader className="pb-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-1.5 text-sm font-heading">
          {submitted ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          ) : (
            <Boxes className="h-4 w-4 text-primary" />
          )}
          Inventeringsrapport
          <span className="text-[11px] font-normal text-muted-foreground">{todayStockholm()}</span>
        </CardTitle>
        <div className="flex items-center gap-1.5">
          {submitted && (
            <Badge className="bg-emerald-600 text-[10px] hover:bg-emerald-600">Inskickad</Badge>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-[11px]"
            onClick={handlePrintSheet}
          >
            <Printer className="mr-1 h-3.5 w-3.5" /> Skriv ut blankett
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-[11px]"
            onClick={() => setArchiveOpen(true)}
          >
            <History className="mr-1 h-3.5 w-3.5" /> Arkiv
          </Button>
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground">
        {submitted
          ? `Klar för i dag — inskickad av ${report?.closed_by || staffName}. Butikens lager följer den här listan.`
          : "Sök produkt, ange mängd i produktens enhet och bekräfta. Listan blir butikens lager när du skickar in — det som inte står med nollställs. Dålig täckning i kylen? Skriv ut blanketten och fyll i för hand."}
      </p>
    </CardHeader>
  );

  // Mobil: kortet visar status och öppnar ifyllningen i helskärm så att
  // träfflistan och de tillagda raderna aldrig hamnar bakom tangentbordet.
  if (isMobile) {
    return (
      <Card className={cn("shadow-card", submitted && "border-emerald-600/50 bg-emerald-500/5")}>
        {headerBlock}
        <CardContent className="space-y-3">
          {isLoading ? (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Laddar dagens rapport…
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              {lines.length > 0 ? totalsText : "Inga produkter tillagda än."}
            </p>
          )}
          <Button className="h-12 w-full" onClick={() => setEditorOpen(true)}>
            <Boxes className="mr-1.5 h-4 w-4" />
            {submitted ? "Visa dagens inventeringsrapport" : lines.length > 0 ? "Fortsätt fylla i" : "Fyll i inventeringsrapport"}
          </Button>
        </CardContent>

        <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
          <DialogContent className="flex h-[100vh] supports-[height:100dvh]:h-[100dvh] max-h-[100vh] supports-[height:100dvh]:max-h-[100dvh] w-screen max-w-none flex-col gap-3 rounded-none p-4 sm:max-w-none">
            <DialogHeader className="shrink-0 text-left">
              <DialogTitle className="text-base">Inventeringsrapport {todayStockholm()}</DialogTitle>
            </DialogHeader>
            <div className="shrink-0">{searchBlock}</div>
            <div className="min-h-0 flex-1 overflow-y-auto">{listBlock}</div>
            <div className="shrink-0 bg-background">{footerBlock}</div>
          </DialogContent>
        </Dialog>

        {archiveDialog}
      </Card>
    );
  }

  return (
    <Card className={cn("shadow-card", submitted && "border-emerald-600/50 bg-emerald-500/5")}>
      {headerBlock}
      <CardContent className="space-y-3">
        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Laddar dagens rapport…
          </div>
        )}
        {searchBlock}
        {listBlock}
        {footerBlock}
      </CardContent>
      {archiveDialog}
    </Card>
  );
}

export default StockReportCard;
