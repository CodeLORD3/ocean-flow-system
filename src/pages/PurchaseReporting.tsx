import { confirmDialog } from "@/components/ui/confirm-dialog";
import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { markOrderLinesBehandlas } from "@/lib/orderStatusSync";
import { recordMovement } from "@/lib/stockLedger";

import { PdfViewer } from "@/components/PdfViewer";
import { PrintPurchaseDocumentButton } from "@/components/purchase/PrintPurchaseDocumentButton";
import { CopyPurchaseReportsButton } from "@/components/purchase/CopyPurchaseReportsButton";
import { supabase } from "@/integrations/supabase/client";
import { fetchPurchaseReportLines, fetchPurchaseReports } from "@/lib/purchaseReportRows";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NumberField } from "@/components/ui/number-field";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { Upload, Loader2, Trash2, Plus, ZoomIn, ZoomOut, RotateCcw, FileText, Search, PackagePlus, Lock, ChevronDown, ChevronUp, CheckCircle2, Pencil, Archive, Scissors, PackageCheck, Mail, RefreshCw } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { PREFILL_KEY, type FilletPrefill } from "@/components/production/ProductionOrderForm";
import { format as fmtDate } from "date-fns";
import { sv as svLocale } from "date-fns/locale";
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from "@/components/ui/resizable";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose } from "@/components/ui/dialog";
import MailIntakePanel from "@/components/purchase/MailIntakePanel";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { format } from "date-fns";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useProducts } from "@/hooks/useProducts";
import { useSuppliers } from "@/hooks/useSuppliers";
import { getPurchaseDocumentUrl } from "@/lib/purchaseDocumentUrl";
import { useSizeGrades, useSupplierArticleMap, learnSupplierArticle } from "@/hooks/useSizeGrades";
import { suggestProducts } from "@/lib/foljesedelMatch";
import { isAuctionLotNumber, extractAuctionLotNumber } from "@/lib/lotNumbers";
import { gradeRangeText } from "@/lib/sizeGrades";
import { useEntityCurrency } from "@/hooks/useEntityCurrency";
import { useFxRate } from "@/hooks/useFxRate";
import { fmtCur, fmtDual, convertWithRate } from "@/lib/currency";

// Magnifying glass overlay for document viewer
function DocumentMagnifier({ children }: { children: React.ReactNode }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0, visible: false, w: 0 });
  const LENS_SIZE = 180;
  const MAGNIFY = 2.5;

  const handleMouseMove = (e: React.MouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top, visible: true, w: rect.width });
  };

  return (
    <div
      ref={containerRef}
      className="relative cursor-none"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setPos((p) => ({ ...p, visible: false }))}
    >
      {children}
      {pos.visible && (
        <div
          className="pointer-events-none absolute border-2 border-foreground/20 rounded-full shadow-lg z-50 overflow-hidden"
          style={{
            width: LENS_SIZE,
            height: LENS_SIZE,
            left: pos.x - LENS_SIZE / 2,
            top: pos.y - LENS_SIZE / 2,
          }}
        >
          <div
            style={{
              position: "absolute",
              width: pos.w,
              left: -(pos.x * MAGNIFY - LENS_SIZE / 2),
              top: -(pos.y * MAGNIFY - LENS_SIZE / 2),
              transform: `scale(${MAGNIFY})`,
              transformOrigin: "0 0",
              pointerEvents: "none",
            }}
          >
            {children}
          </div>
        </div>
      )}
    </div>
  );
}

type ReportLine = {
  id: string;
  report_id: string;
  product_name: string;
  quantity: number;
  unit: string | null;
  unit_price: number | null;
  line_total: number | null;
  product_id: string | null;
  supplier_name: string | null;
  status: string;
  purchase_date: string | null;
  /** Underlag för matchningen — finns på rader inlästa från följesedel. */
  supplier_article_no?: string | null;
  latin_name?: string | null;
  species_fao_code?: string | null;
  presentation?: string | null;
  size_grade?: number | null;
  match_method?: string | null;
  kolli?: number | null;
  kolli_saknas?: boolean | null;
  parti_saknas?: boolean | null;
};

type Report = {
  id: string;
  created_at: string;
  report_date: string;
  file_name: string;
  file_url: string;
  status: string;
  notes: string | null;
  total_amount: number;
  display_name: string | null;
  source_currency?: string | null;
  fx_rate?: number | null;
  total_amount_source?: number | null;
};

// Inline always-editable row
function EditableRow({
  line,
  onSave,
  onDelete,
  products,
  suppliers,
  reports,
  onViewDocument,
  autoFocusQty,
  onQtyFocused,
  locked,
}: {
  line: ReportLine;
  onSave: (updated: Partial<ReportLine>) => void;
  onDelete: () => void;
  products: any[];
  suppliers: any[];
  reports: Report[];
  onViewDocument?: (reportId: string) => void;
  autoFocusQty?: boolean;
  onQtyFocused?: () => void;
  locked?: boolean;
}) {
  const navigate = useNavigate();
  const [productSearch, setProductSearch] = useState("");
  const [productOpen, setProductOpen] = useState(false);
  const [productIdx, setProductIdx] = useState(0);
  const [supplierSearch, setSupplierSearch] = useState("");
  const [supplierOpen, setSupplierOpen] = useState(false);
  const [supplierIdx, setSupplierIdx] = useState(0);
  const saveTimeout = useRef<ReturnType<typeof setTimeout>>();

  const productInputRef = useRef<HTMLInputElement>(null);
  const supplierInputRef = useRef<HTMLInputElement>(null);
  const qtyInputRef = useRef<HTMLInputElement>(null);

  // Sorteringsregister och inlärda artikelkopplingar styr förslagen på raden.
  const { data: grades = [] } = useSizeGrades();
  const { data: articleMap = [] } = useSupplierArticleMap();
  const supplierId =
    suppliers.find((s: any) => s.name === line.supplier_name)?.id ?? null;
  const onLearnArticle = (productId: string) =>
    learnSupplierArticle(supplierId, line.supplier_article_no, productId);



  useEffect(() => {
    if (autoFocusQty && qtyInputRef.current) {
      qtyInputRef.current.focus();
      qtyInputRef.current.select();
      onQtyFocused?.();
    }
  }, [autoFocusQty]);

  const commitField = (field: string, value: any) => {
    if (locked) return;
    const updates: any = { [field]: value };
    if (field === "quantity" || field === "unit_price") {
      const qty = field === "quantity" ? (parseFloat(value) || 0) : line.quantity;
      const price = field === "unit_price" ? (parseFloat(value) || 0) : (line.unit_price ?? 0);
      updates.line_total = qty * price;
    }
    clearTimeout(saveTimeout.current);
    saveTimeout.current = setTimeout(() => onSave(updates), 400);
  };

  // Spärrade grundprodukter (arter med sorteringsregister) och inaktiva
  // produkter är aldrig valbara vid inleverans — bara storleksvarianterna.
  const purchasable = products.filter((p: any) => p.purchasable !== false && p.active !== false);

  const filteredProducts = purchasable.filter((p: any) => {
    if (productSearch.length === 0) return false;
    const q = productSearch.toLowerCase();
    return p.name.toLowerCase().includes(q) || String(p.sku ?? "").toLowerCase().includes(q);
  }).slice(0, 12);

  // Rankade förslag när raden saknar koppling: 3–5 mest sannolika produkter.
  const suggestions = useMemo(() => {
    if (locked || line.product_id) return [];
    return suggestProducts(
      {
        product_name: line.product_name,
        supplier_article_no: line.supplier_article_no ?? null,
        latin_name: line.latin_name ?? null,
        species_fao_code: line.species_fao_code ?? null,
        presentation: line.presentation ?? null,
        size_grade: line.size_grade ?? null,
      },
      { products: products as any, articleMap, supplierId, grades },
    );
  }, [locked, line.product_id, line.product_name, line.supplier_article_no, line.latin_name, line.species_fao_code, line.presentation, line.size_grade, products, articleMap, supplierId, grades]);

  const gradeTextFor = (p: any) => {
    const g = grades.find((x) => x.id === p?.size_grade_id);
    return g ? gradeRangeText(g) : null;
  };

  const filteredSuppliers = suppliers
    .filter((s: any) => supplierSearch.length > 0 && s.name.toLowerCase().includes(supplierSearch.toLowerCase()))
    .slice(0, 10);

  const selectProduct = (p: any) => {
    if (locked) return;
    onSave({
      product_name: p.name,
      product_id: p.id,
      unit: p.unit || line.unit,
      unit_price: line.unit_price || p.cost_price,
      supplier_name: p.suppliers?.name || line.supplier_name,
      line_total: line.quantity * (line.unit_price || p.cost_price || 0),
    });
    // Systemet lär sig valet: samma leverantörsartikel matchas automatiskt nästa gång.
    void onLearnArticle?.(p.id);
    setProductOpen(false);
    setProductSearch("");
    if (productInputRef.current) productInputRef.current.value = p.name;
    setTimeout(() => {
      if (qtyInputRef.current) {
        qtyInputRef.current.focus();
        qtyInputRef.current.select();
      }
    }, 0);
  };

  const selectSupplier = (s: any) => {
    if (locked) return;
    onSave({ supplier_name: s.name });
    setSupplierOpen(false);
    setSupplierSearch("");
    if (supplierInputRef.current) supplierInputRef.current.value = s.name;
  };

  const handleProductKeyDown = (e: React.KeyboardEvent) => {
    if (!productOpen || filteredProducts.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setProductIdx((i) => Math.min(i + 1, filteredProducts.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setProductIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      selectProduct(filteredProducts[productIdx]);
    }
  };

  const handleSupplierKeyDown = (e: React.KeyboardEvent) => {
    if (!supplierOpen || filteredSuppliers.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSupplierIdx((i) => Math.min(i + 1, filteredSuppliers.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSupplierIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      selectSupplier(filteredSuppliers[supplierIdx]);
    }
  };

  const openFillet = () => {
    const payload: FilletPrefill = {
      product_id: line.product_id ?? null,
      sku: products.find((p: any) => p.id === line.product_id)?.sku ?? null,
      name: line.product_name,
      quantity: Number(line.quantity) || 0,
      unit_price: Number(line.unit_price) || 0,
      supplier_name: line.supplier_name ?? null,
      batch_number: null,
      line_id: line.id,
    };
    sessionStorage.setItem(PREFILL_KEY, JSON.stringify(payload));
    navigate("/production");
    setTimeout(() => window.dispatchEvent(new Event("fillet-prefill")), 50);
  };

  const filletButton = (
    <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={openFillet} title="Filéa/tillverka">
      <Scissors className="h-3 w-3 text-primary" />
    </Button>
  );

  if (locked) {
    return (
      <TableRow data-line-id={line.id} className="h-8 opacity-75">
        <TableCell className="py-0.5 px-1.5 text-[11px] min-w-[140px]">{line.product_name}</TableCell>
        <TableCell className="py-0.5 px-1 text-[11px] text-right w-[50px]">{line.quantity}</TableCell>
        <TableCell className="py-0.5 px-1 text-[11px] w-[64px] whitespace-nowrap">{line.unit || "kg"}</TableCell>
        <TableCell className="py-0.5 px-1 text-[11px] text-right w-[64px] tabular-nums">{(line.unit_price ?? 0).toLocaleString("sv-SE")}</TableCell>
        <TableCell className="py-0.5 px-1 text-[11px] w-[88px] truncate">{line.supplier_name || "—"}</TableCell>
        <TableCell className="py-0.5 px-1 text-[11px] w-[62px]">{line.status}</TableCell>
        <TableCell className="py-0.5 px-1 text-[11px] w-[86px]">{line.purchase_date || "—"}</TableCell>
        <TableCell className="py-0.5 px-1 text-[11px] w-[90px]">{filletButton}</TableCell>
        <TableCell className="py-0.5 px-0 w-6"></TableCell>
      </TableRow>
    );
  }


  return (
    <TableRow data-line-id={line.id} className="h-8 group/row">
      <TableCell className="py-0.5 px-1.5 min-w-[140px]">
        <Popover open={productOpen} onOpenChange={setProductOpen}>
          <PopoverTrigger asChild>
            <div className="relative">
              <Input
                ref={productInputRef}
                defaultValue={line.product_name}
                onChange={(e) => {
                  setProductSearch(e.target.value);
                  setProductIdx(0);
                  if (e.target.value.length > 0 && !productOpen) setProductOpen(true);
                  if (e.target.value.length === 0) setProductOpen(false);
                  commitField("product_name", e.target.value);
                }}
                onFocus={(e) => {
                  e.target.select();
                  setProductSearch(e.target.value);
                  if (e.target.value.length > 0) setProductOpen(true);
                }}
                onKeyDown={handleProductKeyDown}
                className="h-6 text-[11px] border-transparent bg-transparent hover:border-input focus:border-input transition-colors px-1 min-w-[120px]"
                placeholder="Sök produkt..."
              />
              {!line.product_id && (
                <span className="absolute right-1 top-1/2 -translate-y-1/2">
                  <Badge variant="outline" className="text-[9px] px-1 py-0 text-amber-600 border-amber-300">Ej kopplad</Badge>
                </span>
              )}
            </div>
          </PopoverTrigger>
          {productSearch.length > 0 && filteredProducts.length > 0 && (
            <PopoverContent className="p-0 w-[280px]" align="start" onOpenAutoFocus={(e) => e.preventDefault()}>
              <div className="max-h-[200px] overflow-y-auto py-1">
                {filteredProducts.map((p: any, i: number) => (
                  <div
                    key={p.id}
                    className={`px-2 py-1.5 text-xs cursor-pointer rounded-sm mx-1 ${i === productIdx ? "bg-accent text-accent-foreground" : "hover:bg-muted"}`}
                    onMouseEnter={() => setProductIdx(i)}
                    onMouseDown={(e) => { e.preventDefault(); selectProduct(p); }}
                  >
                    <div className="font-medium">{p.name}</div>
                    <div className="text-[10px] text-muted-foreground">
                      {p.sku} · {p.category}
                      {gradeTextFor(p) ? ` · ${gradeTextFor(p)}` : ""}
                    </div>
                  </div>
                ))}
              </div>
            </PopoverContent>
          )}
        </Popover>
        {/* Rankade förslag: de mest sannolika produkterna, med sorteringsintervall som stöd. */}
        {!line.product_id && suggestions.length > 0 && (
          <div className="mt-0.5 flex flex-wrap items-center gap-1">
            <span className="text-[9px] uppercase tracking-wide text-muted-foreground">Förslag</span>
            {suggestions.map((s) => (
              <button
                key={s.product.id}
                type="button"
                title={`${s.product.sku} · ${s.reasons.join(", ")}${gradeTextFor(s.product) ? ` · ${gradeTextFor(s.product)}` : ""}`}
                onClick={() => selectProduct(s.product)}
                className="rounded border border-border bg-muted/60 px-1 py-0 text-[10px] hover:border-primary hover:text-primary"
              >
                {s.product.name}
                {gradeTextFor(s.product) ? ` (${gradeTextFor(s.product)})` : ""}
              </button>
            ))}
          </div>
        )}
      </TableCell>

      <TableCell className="py-0.5 px-1 w-[68px]">
        <NumberField
          ref={qtyInputRef}
          value={line.quantity}
          onValueChange={(_raw, n) => commitField("quantity", n ?? 0)}
          className="h-6 sm:h-6 w-full text-[11px] border-transparent bg-transparent hover:border-input focus:border-input transition-colors px-1 text-right tabular-nums"
        />
      </TableCell>
      <TableCell className="py-0.5 px-1 w-[64px]">
        <Select defaultValue={line.unit || "kg"} onValueChange={(v) => onSave({ unit: v })}>
          <SelectTrigger className="h-6 w-full min-w-[56px] px-1.5 text-[11px] border-transparent bg-transparent hover:border-input [&>span]:truncate"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="kg">kg</SelectItem>
            <SelectItem value="st">st</SelectItem>
            <SelectItem value="l">l</SelectItem>
            <SelectItem value="förp">förp</SelectItem>
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className="py-0.5 px-1 w-[58px]">
        <NumberField
          value={line.unit_price ?? 0}
          onValueChange={(_raw, n) => commitField("unit_price", n ?? 0)}
          className="h-6 sm:h-6 text-[11px] w-14 border-transparent bg-transparent hover:border-input focus:border-input transition-colors px-1 text-right"
        />
      </TableCell>
      <TableCell className="py-0.5 px-1 w-[88px]">
        <Popover open={supplierOpen} onOpenChange={setSupplierOpen}>
          <PopoverTrigger asChild>
            <div className="relative">
              <Input
                ref={supplierInputRef}
                defaultValue={line.supplier_name || ""}
                onChange={(e) => {
                  setSupplierSearch(e.target.value);
                  setSupplierIdx(0);
                  if (e.target.value.length > 0 && !supplierOpen) setSupplierOpen(true);
                  if (e.target.value.length === 0) setSupplierOpen(false);
                  commitField("supplier_name", e.target.value || null);
                }}
                onFocus={(e) => {
                  e.target.select();
                  setSupplierSearch(e.target.value);
                  if (e.target.value.length > 0) setSupplierOpen(true);
                }}
                onKeyDown={handleSupplierKeyDown}
                className="h-6 text-[11px] border-transparent bg-transparent hover:border-input focus:border-input transition-colors px-1 w-20"
                placeholder="Sök leverantör..."
              />
            </div>
          </PopoverTrigger>
          {supplierSearch.length > 0 && filteredSuppliers.length > 0 && (
            <PopoverContent className="p-0 w-[220px]" align="start" onOpenAutoFocus={(e) => e.preventDefault()}>
              <div className="max-h-[200px] overflow-y-auto py-1">
                {filteredSuppliers.map((s: any, i: number) => (
                  <div
                    key={s.id}
                    className={`px-2 py-1.5 text-xs cursor-pointer rounded-sm mx-1 ${i === supplierIdx ? "bg-accent text-accent-foreground" : "hover:bg-muted"}`}
                    onMouseEnter={() => setSupplierIdx(i)}
                    onMouseDown={(e) => { e.preventDefault(); selectSupplier(s); }}
                  >
                    <div className="font-medium">{s.name}</div>
                    {s.supplier_type && (
                      <div className="text-[10px] text-muted-foreground">{s.supplier_type}</div>
                    )}
                  </div>
                ))}
              </div>
            </PopoverContent>
          )}
        </Popover>
      </TableCell>
      <TableCell className="py-0.5 px-1 w-[62px]">
        <Select defaultValue={line.status} onValueChange={(v) => onSave({ status: v })}>
          <SelectTrigger className="h-6 w-[58px] text-[11px] border-transparent bg-transparent hover:border-input"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="Beställd">Beställd</SelectItem>
            <SelectItem value="Inköpt">Inköpt</SelectItem>
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className="py-0.5 px-1 w-[86px]">
        <Input
          type="date"
          defaultValue={line.purchase_date || ""}
          onChange={(e) => commitField("purchase_date", e.target.value || null)}
          className="h-6 text-[11px] border-transparent bg-transparent hover:border-input focus:border-input transition-colors px-1 w-[78px]"
        />
      </TableCell>
      <TableCell className="py-0.5 px-1 w-[90px]">
        <div className="flex items-center gap-0.5">
          <Select defaultValue={line.report_id} onValueChange={(v) => onSave({ report_id: v })}>
            <SelectTrigger className="h-6 w-[72px] text-[11px] border-transparent bg-transparent hover:border-input">
              <SelectValue placeholder="—" />
            </SelectTrigger>
            <SelectContent>
              {reports.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  <span className="truncate">{r.file_name}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {line.report_id && onViewDocument && (
            <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={() => onViewDocument(line.report_id)} title="Visa dokument">
              <FileText className="h-3 w-3 text-muted-foreground" />
            </Button>
          )}
          {filletButton}
        </div>
      </TableCell>
      <TableCell className="py-0.5 px-0 w-6">
        <Button variant="ghost" size="icon" className="h-5 w-5" onClick={onDelete}>
          <Trash2 className="h-2.5 w-2.5 text-destructive" />
        </Button>
      </TableCell>
    </TableRow>
  );
}

/**
 * Ett partinummer på en följesedel är flera tecken långt (GFA: 10012.NNNNNNN).
 * Enstaka siffror är nästan alltid kollital som hamnat i fel fält vid inläsningen,
 * så de räknas inte som partinummer.
 */
export function plausibleLots(line: { lot_numbers?: string[] | null }): string[] {
  return ((line.lot_numbers ?? []) as string[])
    .map((n) => String(n).trim())
    .filter((n) => n.length >= 4);
}

/**
 * Auktionsrader saknar ofta tryckt partinummer — då byggs ett spårbart förslag
 * av datum och fartyg, t.ex. "AUK-2026-09-17-ARKO". Saknas fartyg används artens
 * namn i stället, så varje rad ändå får ett unikt spårbart nummer.
 */
export function suggestLotNumber(
  line: { vessel_name?: string | null; catch_date_from?: string | null; product_name?: string | null },
  documentDate?: string | null,
): string | null {
  const slug = (text: string) =>
    text
      .toUpperCase()
      .replace(/[ÅÄ]/g, "A")
      .replace(/Ö/g, "O")
      .replace(/[^A-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  const date = (line.catch_date_from || documentDate || "").slice(0, 10);
  if (!date) return null;
  const vessel = String(line.vessel_name ?? "").trim();
  const code = slug(vessel) || slug(String(line.product_name ?? "").trim());
  return code ? `AUK-${date}-${code}` : null;
}


/** En rad i partinummerlistan: visar inläst nummer eller låter dig fylla i det. */
function LotNumberEditor({
  line,
  documentDate,
  locked,
  onSave,
  onSaveKolli,
}: {
  line: any;
  documentDate?: string | null;
  locked: boolean;
  onSave: (numbers: string[]) => void;
  onSaveKolli: (kolli: number | null) => void;
}) {
  const lots = plausibleLots(line);
  const raw = ((line.lot_numbers ?? []) as string[]).filter(Boolean);
  const [value, setValue] = useState("");
  const suggestion = suggestLotNumber(line, documentDate);

  const save = (text: string) => {
    const numbers = text
      .split(/[,\s]+/)
      .map((n) => extractAuctionLotNumber(n) ?? n.trim())
      .filter(Boolean);
    if (!numbers.length) return;
    onSave(numbers);
    setValue("");
  };

  const kolliMissing = line.kolli == null && !!line.kolli_saknas;
  const partiMissing = lots.length === 0 && !!line.parti_saknas;

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px] min-w-0">
      <span className="truncate flex-1 min-w-[90px] text-muted-foreground">{line.product_name}</span>
      {locked ? (
        <span className="tabular-nums" title="Antal kolli">{line.kolli != null ? `${line.kolli} kolli` : ""}</span>
      ) : (
        <Input
          key={`k-${line.id}-${line.kolli ?? ""}`}
          aria-label={`Kolli för ${line.product_name}`}
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          className="h-5 w-[52px] px-1 text-[11px] tabular-nums"
          placeholder="kolli"
          defaultValue={line.kolli ?? ""}
          onBlur={(e) => {
            const k = parseKolli(e.target.value);
            if (k !== (line.kolli ?? null)) onSaveKolli(k);
          }}
        />
      )}
      {kolliMissing && <Badge variant="destructive" className="h-4 px-1 text-[9px]">Kolli saknas</Badge>}
      {partiMissing && <Badge variant="destructive" className="h-4 px-1 text-[9px]">Parti saknas</Badge>}
      {lots.length > 0 ? (
        <>
          {lots.map((n) => (
            <span
              key={n}
              className={`font-mono tabular-nums ${isAuctionLotNumber(n) ? "text-emerald-600" : "text-foreground"}`}
              title={isAuctionLotNumber(n) ? "Spårbarhetsnummer från fiskauktionen" : "Partinummer"}
            >
              {n}
            </span>
          ))}
          {!locked && (
            <Button
              variant="ghost"
              size="sm"
              className="h-5 px-1 text-[10px] text-muted-foreground"
              onClick={() => onSave([])}
            >
              Rensa
            </Button>
          )}
        </>
      ) : locked ? (
        <span className="text-muted-foreground/60">
          {raw.length > 0 ? `${raw.join(", ")}?` : "saknas — lås upp för att fylla i"}
        </span>
      ) : (
        <>
          {raw.length > 0 && (
            <span className="font-mono tabular-nums text-amber-600" title="Inläst värde ser inte ut som ett partinummer">
              {raw.join(", ")}?
            </span>
          )}
          <Input
            className="h-5 w-[150px] px-1.5 text-[11px] font-mono"
            placeholder="10012.6194994"
            title="Spårbarhetsnummer från fiskauktionen, t.ex. 10012.6194994"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onBlur={() => save(value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") save(value);
            }}
          />
          {suggestion && (
            <Button
              variant="ghost"
              size="sm"
              className="h-5 px-1 text-[10px]"
              title={`Använd ${suggestion}`}
              onClick={() => onSave([suggestion])}
            >
              Fartyg + datum
            </Button>
          )}
        </>
      )}
    </div>
  );
}


/** Valutastämpel som sparas historiskt på inköpet när leverantören fakturerar i annan valuta. */
type PurchaseFx = {
  source_currency: string;
  fx_rate: number | null;
  fx_source: string | null;
  fx_rate_date: string;
};

// Collapsible report section

function ReportSection({
  report,
  lines,
  products,
  suppliers,
  reports,
  onUpdateLine,
  onDeleteLine,
  onViewDocument,
  onSelect,
  onConfirm,
  onUnlock,
  onRenameReport,
  onUpdateReportDate,
  focusLineId,
  onQtyFocused,
  entityCurrency,
}: {
  report: Report;
  lines: ReportLine[];
  products: any[];
  suppliers: any[];
  reports: Report[];
  onUpdateLine: (id: string, updates: Partial<ReportLine>) => void;
  onDeleteLine: (id: string) => void;
  onViewDocument: (reportId: string) => void;
  onSelect?: (reportId: string) => void;
  onConfirm: (reportId: string, fx: PurchaseFx | null) => void;
  onUnlock: (reportId: string) => void;
  onRenameReport: (reportId: string, newName: string) => void;
  onUpdateReportDate: (reportId: string, newDate: string) => void;
  focusLineId: string | null;
  onQtyFocused: () => void;
  entityCurrency: string;
}) {
  const isLocked = report.status === "Godkänd";
  const [expanded, setExpanded] = useState(!isLocked);
  const [editing, setEditing] = useState(false);
  const displayName = report.display_name || report.file_name;
  const [editName, setEditName] = useState(displayName);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing && nameInputRef.current) {
      nameInputRef.current.focus();
      nameInputRef.current.select();
    }
  }, [editing]);

  const commitRename = () => {
    const trimmed = editName.trim();
    if (trimmed && trimmed !== displayName) {
      onRenameReport(report.id, trimmed);
    } else {
      setEditName(displayName);
    }
    setEditing(false);
  };

  const sectionTotal = lines.reduce((s, l) => s + (l.line_total ?? 0), 0);

  // Leverantörens fakturavaluta styr vilken valuta beloppen matas in i. Skiljer
  // den sig från bolagets valuta (Componia AG = CHF) visas ursprungsvalutan
  // först och bolagsvalutan som referens.
  const supplierCurrency = useMemo(() => {
    const names = Array.from(new Set(lines.map((l) => l.supplier_name).filter(Boolean) as string[]));
    const curs = Array.from(
      new Set(
        names
          .map((n) => String((suppliers.find((s: any) => s.name === n) as any)?.currency || "").trim().toUpperCase())
          .filter(Boolean),
      ),
    );
    if (report.source_currency) return String(report.source_currency).toUpperCase();
    return curs.length === 1 ? curs[0] : entityCurrency;
  }, [lines, suppliers, entityCurrency, report.source_currency]);

  const needsFx = supplierCurrency !== entityCurrency;
  const { data: liveFx } = useFxRate(supplierCurrency, entityCurrency, needsFx && !isLocked);
  const [fxInput, setFxInput] = useState<string>("");
  const effectiveFx = needsFx
    ? Number(fxInput) > 0
      ? Number(fxInput)
      : report.fx_rate ?? liveFx?.rate ?? null
    : null;
  const fxPayload: PurchaseFx | null = needsFx
    ? {
        source_currency: supplierCurrency,
        fx_rate: effectiveFx,
        fx_source: Number(fxInput) > 0 ? "manuell" : liveFx?.source ?? null,
        fx_rate_date: new Date().toISOString().slice(0, 10),
      }
    : null;
  const totalText = needsFx
    ? fmtDual(sectionTotal, supplierCurrency, effectiveFx, entityCurrency)
    : fmtCur(sectionTotal, entityCurrency, { minimumFractionDigits: 2 } as any);

  return (
    <div className="border-b last:border-b-0">
      {/* Section header */}
      <div
        className={`group w-full flex items-center gap-2 px-3 py-2.5 text-left transition-colors cursor-pointer ${
          isLocked ? "bg-muted/40 hover:bg-muted/60" : "bg-muted/20 hover:bg-muted/40"
        }`}
        onClick={() => { if (editing) return; onSelect?.(report.id); setExpanded(!expanded); }}
      >
        {expanded ? <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />}
        {isLocked ? (
          <Lock className="h-3.5 w-3.5 shrink-0 text-primary" />
        ) : (
          <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        )}
        {editing ? (
          <Input
            ref={nameInputRef}
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitRename();
              if (e.key === "Escape") { setEditName(displayName); setEditing(false); }
            }}
            onClick={(e) => e.stopPropagation()}
            className="h-7 text-sm font-medium flex-1 px-1.5"
          />
        ) : (
          <span
            className="font-medium text-sm truncate flex-1"
            onDoubleClick={(e) => { e.stopPropagation(); setEditing(true); }}
          >
            {displayName}
          </span>
        )}
        {!editing && (
          <button
            onClick={(e) => { e.stopPropagation(); setEditing(true); }}
            className="shrink-0 opacity-0 group-hover:opacity-100 hover:text-foreground text-muted-foreground"
          >
            <Pencil className="h-3 w-3" />
          </button>
        )}
        <span className="text-xs text-muted-foreground shrink-0">
          {lines.length} rader · {totalText}
        </span>
        <div className="shrink-0 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Label htmlFor={`report-date-${report.id}`} className="text-[10px] text-muted-foreground">
            Datum
          </Label>
          <Input
            id={`report-date-${report.id}`}
            type="date"
            value={report.report_date}
            disabled={isLocked}
            onChange={(e) => {
              const v = e.target.value;
              if (v && v !== report.report_date) onUpdateReportDate(report.id, v);
            }}
            className="h-6 text-[11px] px-1.5 w-[120px]"
            title="Rapportdatum – styr vilken dag rapporten arkiveras under"
          />
        </div>
        {isLocked ? (
          <>
            <Badge className="text-[10px] shrink-0 bg-primary/10 text-primary border-primary/20" variant="outline">
              <CheckCircle2 className="h-3 w-3 mr-0.5" /> Bekräftad
            </Badge>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-6 text-[10px] px-2 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Pencil className="h-3 w-3 mr-1" /> Redigera
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Lås upp inköpsrapport?</AlertDialogTitle>
                  <AlertDialogDescription>
                    <strong>{displayName}</strong> kommer att låsas upp så att raderna kan redigeras.
                    Lagersaldot för Grossist Flytande som tidigare lades till av denna rapport återställs,
                    och du måste bekräfta inköpet igen för att lägga till varorna på nytt.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Avbryt</AlertDialogCancel>
                  <AlertDialogAction onClick={() => onUnlock(report.id)}>
                    Lås upp
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        ) : (
          <Badge variant="secondary" className="text-[10px] shrink-0">Ej bekräftad</Badge>
        )}
      </div>

      {report.file_url && (
        <div className="px-3 py-2">
          <PrintPurchaseDocumentButton reportId={report.id} fileUrl={report.file_url} fileName={report.file_name} />
        </div>
      )}

      {/* Expanded content */}
      {expanded && (
        <div>
          <Table>
            <TableHeader>
              <TableRow className="h-7">
                <TableHead className="py-0.5 px-1.5 text-[11px] min-w-[140px]">Produkt</TableHead>
                <TableHead className="py-0.5 px-1 text-[11px] text-right w-[68px]">Antal</TableHead>
                <TableHead className="py-0.5 px-1 text-[11px] w-[64px]">Enhet</TableHead>
                <TableHead className="py-0.5 px-1 text-[11px] text-right w-[64px]">Pris</TableHead>
                <TableHead className="py-0.5 px-1 text-[11px] w-[88px]">Leverantör</TableHead>
                <TableHead className="py-0.5 px-1 text-[11px] w-[62px]">Status</TableHead>
                <TableHead className="py-0.5 px-1 text-[11px] w-[86px]">Datum</TableHead>
                <TableHead className="py-0.5 px-1 text-[11px] w-[90px]">Dokument</TableHead>
                <TableHead className="py-0.5 px-0 w-6"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lines.map((l) => (
                <EditableRow
                  key={l.id}
                  line={l}
                  onSave={(updates) => onUpdateLine(l.id, updates)}
                  onDelete={() => onDeleteLine(l.id)}
                  products={products}
                  suppliers={suppliers}
                  reports={reports}
                  onViewDocument={onViewDocument}
                  autoFocusQty={focusLineId === l.id}
                  onQtyFocused={onQtyFocused}
                  locked={isLocked}
                />
              ))}
            </TableBody>
          </Table>

          {/* Partinummer per rad — visar om följesedelns batchnummer lästes in */}
          <div className="px-3 py-2 border-t bg-muted/10 space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-medium text-muted-foreground">Kolli och partinummer från följesedeln</span>
              <span className="text-[10px] font-medium tabular-nums">Summa {sumKolli(lines as any)} kolli</span>
              {lines.some((l) => (l.kolli == null && l.kolli_saknas) || (plausibleLots(l as any).length === 0 && l.parti_saknas)) && (
                <Badge variant="destructive" className="h-4 px-1 text-[9px]">Uppgifter saknas</Badge>
              )}
              <span className="text-[10px] text-muted-foreground tabular-nums">
                {lines.filter((l) => plausibleLots(l as any).length > 0).length} av {lines.length} rader
              </span>
              {!isLocked && lines.some((l) => plausibleLots(l as any).length === 0) && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-6 px-2 text-[10px]"
                  onClick={() => {
                    const docDate = (report as any).document_date ?? report.report_date;
                    lines.forEach((l) => {
                      if (plausibleLots(l as any).length > 0) return;
                      const s = suggestLotNumber(l as any, docDate);
                      if (s) onUpdateLine(l.id, { lot_numbers: [s] } as any);
                    });
                  }}
                >
                  Fyll i alla saknade
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-0.5">
              {lines.map((l) => (
                <LotNumberEditor
                  key={l.id}
                  line={l as any}
                  documentDate={(report as any).document_date ?? report.report_date}
                  locked={isLocked}
                  onSave={(numbers) => onUpdateLine(l.id, { lot_numbers: numbers, parti_saknas: false } as any)}
                  onSaveKolli={(kolli) => onUpdateLine(l.id, { kolli, kolli_saknas: false })}
                />
              ))}
            </div>
          </div>


          {/* Confirm button for unlocked sections */}
          {!isLocked && lines.length > 0 && (
            <div className="flex items-center justify-between px-3 py-2 border-t bg-muted/10">
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => onViewDocument(report.id)}>
                  <FileText className="h-3.5 w-3.5 mr-1" /> Visa dokument
                </Button>
                {needsFx && (
                  <div className="flex items-center gap-1.5">
                    <Label htmlFor={`fx-${report.id}`} className="text-[10px] text-muted-foreground">
                      Kurs {supplierCurrency}→{entityCurrency}
                    </Label>
                    <Input
                      id={`fx-${report.id}`}
                      type="number"
                      inputMode="decimal"
                      step="0.0001"
                      className="h-6 w-[86px] text-[11px] px-1.5 tabular-nums"
                      placeholder={effectiveFx ? effectiveFx.toFixed(4) : ""}
                      value={fxInput}
                      onChange={(e) => setFxInput(e.target.value)}
                    />
                    <span className="text-[10px] text-muted-foreground">
                      {Number(fxInput) > 0
                        ? "manuell kurs"
                        : liveFx
                          ? `${liveFx.source} · ${new Date(liveFx.fetchedAt).toLocaleTimeString("sv-SE")}`
                          : "hämtar kurs…"}
                    </span>
                  </div>
                )}
              </div>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="sm" className="h-8">
                    <Lock className="h-3.5 w-3.5 mr-1.5" />
                    Bekräfta inköp
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Bekräfta inköp</AlertDialogTitle>
                    <AlertDialogDescription>
                      Du är på väg att låsa <strong>{displayName}</strong> med {lines.length} rader
                      och ett totalt värde på{" "}
                      <strong>{totalText}</strong>.
                      <br /><br />
                      När inköpet är bekräftat kan raderna inte längre redigeras. Dokumentet och listan kommer att vikas ihop.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Avbryt</AlertDialogCancel>
                    <AlertDialogAction onClick={() => onConfirm(report.id, fxPayload)}>
                      <CheckCircle2 className="h-4 w-4 mr-1" /> Bekräfta
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import PostIncomingDialog from "@/components/purchase/PostIncomingDialog";
import { buildSupplierIndex, lookupSupplier, matchProduct } from "@/lib/foljesedelMatch";
import { unpostPurchaseReport } from "@/lib/purchaseReportPosting";
import { edgeErrorMessage } from "@/lib/edgeError";
import { safeDate } from "@/lib/parsedDates";
import { kolliFieldsFromParsed, parseKolli, sumKolli } from "@/lib/purchaseLineKolli";

/** SHA-256 av filen — grunden för dubblettspärren vid uppladdning. */
async function sha256Hex(file: File): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export default function PurchaseReporting() {
  const queryClient = useQueryClient();
  const [uploading, setUploading] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [docExpanded, setDocExpanded] = useState(true);
  const [zoom, setZoom] = useState(1);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchIdx, setSearchIdx] = useState(0);
  const [focusLineId, setFocusLineId] = useState<string | null>(null);
  const [filterSupplier, setFilterSupplier] = useState<string>("all");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [postOpen, setPostOpen] = useState(false);
  const [mailOpen, setMailOpen] = useState(false);

  // New product dialog
  const [newProductOpen, setNewProductOpen] = useState(false);
  const [newProduct, setNewProduct] = useState({
    name: "",
    sku: "",
    category: "Fisk",
    unit: "kg",
    cost_price: "",
    wholesale_price: "",
    retail_suggested: "",
  });

  const { data: products = [] } = useProducts();
  const { data: sizeGrades = [] } = useSizeGrades();
  const { data: suppliers = [] } = useSuppliers();
  const { currency: entityCurrency } = useEntityCurrency();

  const { data: reports = [], isLoading: reportsLoading } = useQuery({
    queryKey: ["purchase-reports"],
    queryFn: async () => {
      return await fetchPurchaseReports(false) as Report[];
    },
  });

  const { data: allLines = [] } = useQuery({
    queryKey: ["purchase-report-lines"],
    queryFn: async () => {
      return await fetchPurchaseReportLines() as ReportLine[];
    },
  });

  // Latest archived report — used for the empty-state banner so the user can
  // see when they last added a purchase report and jump to the archive.
  const { data: latestArchived } = useQuery({
    queryKey: ["purchase-reports-latest-archived"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("purchase_reports")
        .select("id, file_name, display_name, created_at, archived_at, total_amount")
        .not("archived_at", "is", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: archivedCount } = useQuery({
    queryKey: ["purchase-reports-archived-count"],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("purchase_reports")
        .select("*", { count: "exact", head: true })
        .not("archived_at", "is", null);
      if (error) throw error;
      return count ?? 0;
    },
  });

  const selectedReport = reports.find((r) => r.id === selectedReportId) ?? null;

  // Finns bara en rapport ska den vara vald automatiskt — annars ser knappen
  // "Bokför inleverans" spärrad ut utan att användaren gjort något fel.
  useEffect(() => {
    if (!selectedReportId && reports.length === 1) setSelectedReportId(reports[0].id);
  }, [selectedReportId, reports]);

  // Build lookup: product_id -> category
  const productCategoryMap = new Map(products.map((p: any) => [p.id, p.category]));

  // Unique suppliers & categories from lines
  const uniqueSuppliers = [...new Set(allLines.map((l) => l.supplier_name).filter(Boolean))].sort() as string[];
  const uniqueCategories = [...new Set(
    allLines.map((l) => l.product_id ? productCategoryMap.get(l.product_id) : null).filter(Boolean)
  )].sort() as string[];

  // Filtered lines
  const filteredLines = allLines.filter((l) => {
    if (filterSupplier !== "all" && l.supplier_name !== filterSupplier) return false;
    if (filterCategory !== "all") {
      const cat = l.product_id ? productCategoryMap.get(l.product_id) : null;
      if (cat !== filterCategory) return false;
    }
    return true;
  });

  // Group filtered lines by report_id
  const groupedByReport = new Map<string, ReportLine[]>();
  for (const line of filteredLines) {
    const existing = groupedByReport.get(line.report_id) || [];
    existing.push(line);
    groupedByReport.set(line.report_id, existing);
  }

  // Order: unlocked reports first, then locked, each sub-sorted by created_at desc
  const unlockedReports = reports.filter((r) => r.status !== "Godkänd" && groupedByReport.has(r.id));
  const lockedReports = reports.filter((r) => r.status === "Godkänd" && groupedByReport.has(r.id));

  const deleteReport = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from("purchase_report_lines").delete().eq("report_id", id);
      const { error } = await supabase.from("purchase_reports").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["purchase-reports"] });
      queryClient.invalidateQueries({ queryKey: ["purchase-report-lines"] });
      if (selectedReportId) setSelectedReportId(null);
      toast({ title: "Rapport raderad" });
    },
  });

  const deleteLine = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("purchase_report_lines").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["purchase-report-lines"] }),
  });

  const updateLine = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<ReportLine> & { id: string }) => {
      const { error } = await supabase.from("purchase_report_lines").update(updates).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["purchase-report-lines"] });
      toast({ title: "Rad uppdaterad" });
    },
  });

  const renameReport = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const { error } = await supabase.from("purchase_reports").update({ display_name: name } as any).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["purchase-reports"] });
      toast({ title: "Namn uppdaterat" });
    },
  });

  const updateReportDate = useMutation({
    mutationFn: async ({ id, date }: { id: string; date: string }) => {
      const { error } = await supabase
        .from("purchase_reports")
        .update({ report_date: date } as any)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["purchase-reports"] });
      toast({ title: "Rapportdatum uppdaterat" });
    },
    onError: (e: any) => toast({ title: "Fel", description: e.message, variant: "destructive" }),
  });

  const GROSSIST_FLYTANDE_ID = "5da57ad6-f72c-4a84-9873-87174d194e10";

  const confirmReport = useMutation({
    mutationFn: async ({ reportId, fx }: { reportId: string; fx: PurchaseFx | null }) => {
      const lines = allLines.filter((l) => l.report_id === reportId);
      const total = lines.reduce((s, l) => s + (l.line_total ?? 0), 0);

      // Fakturerar leverantören i annan valuta än bolaget sparas originalbelopp,
      // kurs och konverterat belopp så att bokfört värde aldrig ändras i efterhand.
      const rate = fx?.fx_rate ?? null;
      const reportUpdate: any = { status: "Godkänd", total_amount: total };
      if (fx && rate) {
        reportUpdate.total_amount = convertWithRate(total, rate);
        reportUpdate.total_amount_source = total;
        reportUpdate.source_currency = fx.source_currency;
        reportUpdate.fx_rate = rate;
        reportUpdate.fx_source = fx.fx_source;
        reportUpdate.fx_rate_date = fx.fx_rate_date;
      }
      const { error } = await supabase
        .from("purchase_reports")
        .update(reportUpdate)
        .eq("id", reportId);
      if (error) throw error;

      if (fx && rate) {
        for (const l of lines) {
          const unitSource = Number(l.unit_price) || 0;
          const totalSource = Number(l.line_total) || 0;
          await supabase
            .from("purchase_report_lines")
            .update({
              source_currency: fx.source_currency,
              fx_rate: rate,
              unit_price_source: unitSource,
              line_total_source: totalSource,
            } as any)
            .eq("id", l.id);
        }
      }

      // Lagret bokförs av "Bokför inleverans" (partier + rörelse), inte här —
      // annars skulle samma inleverans hamna på lagret två gånger.
      const productLines = lines.filter((l) => l.product_id);


      // Auto-update order line statuses (no-op, kept for compatibility)
      const confirmedProductIds = productLines.map((l) => l.product_id!).filter(Boolean);
      await markOrderLinesBehandlas(confirmedProductIds);
    },
    onSuccess: (_data, vars) => {
      const reportId = vars.reportId;
      queryClient.invalidateQueries({ queryKey: ["purchase-reports"] });
      queryClient.invalidateQueries({ queryKey: ["product_stock_locations"] });
      queryClient.invalidateQueries({ queryKey: ["all_stock_locations"] });
      queryClient.invalidateQueries({ queryKey: ["shop_orders"] });
      // Godkännande och bokföring är ett enda steg: bokföringsrutan öppnas
      // direkt på samma rapport så att partierna hamnar i inköpslagret nu.
      setSelectedReportId(reportId);
      setPostOpen(true);
      toast({
        title: "Inköp bekräftat",
        description: "Bokför partierna till inköpslagret i rutan som öppnats.",
      });
    },
  });

  const unlockReport = useMutation({
    mutationFn: async (reportId: string) => {
      // Är rapporten bokförd motbokas partierna först; saldot suddas aldrig ut.
      const report = reports.find((r) => r.id === reportId) as any;
      if (report?.posted_at) await unpostPurchaseReport(reportId);


      const { error } = await supabase
        .from("purchase_reports")
        .update({ status: "Klar" })
        .eq("id", reportId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["purchase-reports"] });
      queryClient.invalidateQueries({ queryKey: ["product_stock_locations"] });
      queryClient.invalidateQueries({ queryKey: ["all_stock_locations"] });
      toast({ title: "Rapport upplåst", description: "Du kan nu redigera raderna. Bekräfta igen när du är klar." });
    },
    onError: (e: any) => toast({ title: "Fel", description: e.message, variant: "destructive" }),
  });

  // Add line from search (existing product)
  const addLineFromProduct = useMutation({
    mutationFn: async (product: any) => {
      let reportId = selectedReportId;
      if (!reportId) {
        const today = format(new Date(), "yyyy-MM-dd");
        const { data: newReport, error: rErr } = await supabase
          .from("purchase_reports")
          .insert({ file_name: `Manuell rapport ${today}`, file_url: "", status: "Klar", report_date: today } as any)
          .select()
          .single();
        if (rErr) throw rErr;
        reportId = newReport.id;
        setSelectedReportId(reportId);
      }
      const { data: newLine, error } = await supabase.from("purchase_report_lines").insert({
        report_id: reportId,
        product_name: product.name,
        product_id: product.id,
        quantity: 0,
        unit: product.unit || "kg",
        unit_price: product.cost_price || 0,
        line_total: 0,
        supplier_name: product.suppliers?.name || null,
        status: "Inköpt",
        purchase_date: format(new Date(), "yyyy-MM-dd"),
      }).select("id").single();
      if (error) throw error;
      return newLine.id;
    },
    onSuccess: (newLineId, product) => {
      queryClient.invalidateQueries({ queryKey: ["purchase-reports"] });
      queryClient.invalidateQueries({ queryKey: ["purchase-report-lines"] });
      setSearchQuery("");
      setSearchOpen(false);
      setFocusLineId(newLineId);
      toast({ title: `${product.name} tillagd` });
    },
  });

  // Create new product + add as line
  const createProductAndAdd = useMutation({
    mutationFn: async () => {
      const { data: created, error: pErr } = await supabase
        .from("products")
        .insert({
          name: newProduct.name,
          sku: newProduct.sku || `NEW-${Date.now()}`,
          category: newProduct.category,
          unit: newProduct.unit,
          cost_price: parseFloat(newProduct.cost_price) || 0,
          wholesale_price: parseFloat(newProduct.wholesale_price) || 0,
          retail_suggested: parseFloat(newProduct.retail_suggested) || 0,
        } as any)
        .select()
        .single();
      if (pErr) throw pErr;

      if (selectedReportId) {
        const { error: lErr } = await supabase.from("purchase_report_lines").insert({
          report_id: selectedReportId,
          product_name: created.name,
          product_id: created.id,
          quantity: 0,
          unit: created.unit || "kg",
          unit_price: created.cost_price || 0,
          line_total: 0,
          status: "Inköpt",
          purchase_date: format(new Date(), "yyyy-MM-dd"),
        });
        if (lErr) throw lErr;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["purchase-report-lines"] });
      setNewProductOpen(false);
      setNewProduct({ name: "", sku: "", category: "Fisk", unit: "kg", cost_price: "", wholesale_price: "", retail_suggested: "" });
      toast({ title: "Ny produkt skapad och tillagd" });
    },
  });

  /** Tolkar en uppladdad fil och skriver raderna på en befintlig rapport. */
  const parseIntoReport = useCallback(
    async (reportId: string, fileUrl: string, fileHash?: string) => {
      const report = { id: reportId };
      setParsing(true);
      try {
          const { data: fnData, error: fnError } = await supabase.functions.invoke("parse-foljesedel", {
            body: { fileUrl, fileHash },
          });

          if (fnError) throw fnError;
          if (fnData?.error) throw new Error(fnData.error);

          const parsedProducts = fnData.products || [];
          const doc = fnData.document || {};

          // Leverantörsbindning med produktimportens normalisering.
          const supplierIndex = buildSupplierIndex(suppliers as any);
          const supplierId = doc.supplier_name
            ? lookupSupplier(supplierIndex, String(doc.supplier_name))?.id ?? null
            : null;

          // Dubblettspärr steg 2: samma dokumentnummer (eller dokumentdatum när
          // numret saknas, som på auktionsavräkningar) från samma leverantör.
          if (supplierId) {
            let dupQuery = supabase
              .from("purchase_reports")
              .select("id, file_name")
              .eq("supplier_id", supplierId)
              .neq("id", report.id);
            dupQuery = doc.document_number
              ? dupQuery.eq("document_number", String(doc.document_number))
              : dupQuery.eq("document_date", doc.document_date ?? format(new Date(), "yyyy-MM-dd"));
            const { data: dup } = await dupQuery.limit(1).maybeSingle();
            if (dup) {
              toast({
                title: "Möjlig dubblett",
                description: `Samma leverantör och ${doc.document_number ? "dokumentnummer" : "dokumentdatum"} finns redan som "${(dup as any).file_name}".`,
                variant: "destructive",
              });
            }
          }

          // Dokumentdatumet från handlingen styr rapportdatumet.
          const docDate = safeDate(doc.document_date) || safeDate(doc.delivery_date) || null;
          await supabase
            .from("purchase_reports")
            .update({
              supplier_id: supplierId,
              supplier_name_raw: doc.supplier_name ?? null,
              document_number: doc.document_number ?? null,
              document_type: doc.document_type ?? "foljesedel",
              document_date: safeDate(doc.document_date),
              delivery_date: safeDate(doc.delivery_date),
              total_ex_vat: doc.total_ex_vat ?? null,
              notes: doc.notes ?? null,
              ...(docDate ? { report_date: docDate } : {}),
            } as any)
            .eq("id", report.id);

          if (parsedProducts.length > 0) {
            const { data: aliases } = await supabase.from("species_latin_aliases").select("alias, latin_name");
            const { data: articleMap } = await supabase
              .from("supplier_article_map")
              .select("supplier_id, supplier_article_no, product_id");

            const accepted: any[] = [];
            const rejected: any[] = [];

            parsedProducts.forEach((p: any, index: number) => {
              if (!p.product_name || !(Number(p.quantity) > 0)) {
                rejected.push({
                  report_id: report.id,
                  row_index: index + 1,
                  reason: !p.product_name ? "Produktnamn saknas" : "Kvantitet saknas eller är noll",
                  raw_data: p,
                });
                return;
              }

              const match = matchProduct(p, {
                products: products as any,
                aliases: (aliases ?? []) as any,
                articleMap: (articleMap ?? []) as any,
                supplierId,
                grades: sizeGrades as any,
              });

              const qty = Number(p.quantity) || 0;
              const unitPrice = Number(p.unit_price ?? 0) || 0;
              // Radsumma saknas ibland i dokumentet — räkna då fram den.
              const lineTotal = Number(p.line_total ?? 0) || qty * unitPrice;
              const ordered = Number(p.ordered_quantity ?? 0) || null;

              accepted.push({
                report_id: report.id,
                product_name: p.product_name,
                product_id: match.needsConfirmation ? null : match.productId,
                match_method: match.method,
                supplier_article_no: p.supplier_article_no ?? null,
                size_grade: p.size_grade ?? null,
                quantity: qty,
                ordered_quantity: ordered,
                qty_variance_flag: !!ordered && Math.abs(qty - ordered) / ordered > 0.1,
                unit: p.unit ?? "kg",
                unit_price: unitPrice,
                line_total: lineTotal,
                amount_mismatch:
                  lineTotal > 0 && unitPrice > 0 &&
                  Math.abs(lineTotal - unitPrice * qty) > Math.max(1, lineTotal * 0.02),
                latin_name: p.latin_name ?? null,
                species_fao_code: p.species_fao_code ?? null,
                lot_numbers: Array.isArray(p.lot_numbers) ? p.lot_numbers.filter(Boolean) : [],
                ...kolliFieldsFromParsed(p),
                best_before: safeDate(p.best_before),
                catch_area: p.catch_area ?? null,
                catch_date_from: safeDate(p.catch_date_from),
                catch_date_to: safeDate(p.catch_date_to),
                fishing_gear: p.fishing_gear ?? null,
                fishing_gear_code: p.fishing_gear_code ?? null,
                vessel_name: p.vessel_name ?? null,
                vessel_reg: p.vessel_reg ?? null,
                vessel_nation: p.vessel_nation ?? null,
                presentation: p.presentation ?? null,
                condition: p.condition ?? null,
                grade: p.grade ?? null,
                certificate: p.certificate ?? null,
                supplier_name: doc.supplier_name ?? null,
                status: "Inköpt",
                purchase_date: docDate || format(new Date(), "yyyy-MM-dd"),
              });
            });

            if (rejected.length) {
              await supabase.from("purchase_report_rejected_lines").insert(rejected);
            }

            if (accepted.length) {
              const { error: linesError } = await supabase.from("purchase_report_lines").insert(accepted);
              if (linesError) throw linesError;
            }

            const total = accepted.reduce((s: number, p: any) => s + (p.line_total ?? 0), 0);
            await supabase.from("purchase_reports").update({ status: "Klar", total_amount: total }).eq("id", report.id);
          } else {
            await supabase.from("purchase_reports").update({ status: "Inga produkter hittades" }).eq("id", report.id);
          }

          queryClient.invalidateQueries({ queryKey: ["purchase-reports"] });
          queryClient.invalidateQueries({ queryKey: ["purchase-report-lines"] });
          toast({ title: "Följesedel bearbetad", description: `${parsedProducts.length} produkter extraherade.` });
      } catch (err: any) {
        console.error(err);
        const reason = await edgeErrorMessage(err, "Kunde inte bearbeta filen.");
        // Rapporten får aldrig ligga kvar som "Bearbetar" när tolkningen brutit.
        await supabase
          .from("purchase_reports")
          .update({ status: "Fel", notes: reason } as any)
          .eq("id", reportId);
        queryClient.invalidateQueries({ queryKey: ["purchase-reports"] });
        toast({ title: "Fel", description: reason, variant: "destructive" });
        throw err;
      } finally {
        setParsing(false);
      }
    },
    [queryClient, products, suppliers, sizeGrades],
  );

  const handleFileUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const isValid = file.type.startsWith("image/") || file.type === "application/pdf";
      if (!isValid) {
        toast({ title: "Ogiltigt format", description: "Ladda upp en bild eller PDF.", variant: "destructive" });
        return;
      }

      setUploading(true);
      // Behövs utanför try: misslyckas tolkningen ska rapporten markeras som
      // fel i stället för att ligga kvar på "Bearbetar" för alltid.
      let createdReportId: string | null = null;
      try {
        // Dubblettspärr steg 1: samma fil har redan lästs in.
        const fileHash = await sha256Hex(file);
        const { data: sameFile } = await supabase
          .from("purchase_reports")
          .select("id, file_name, report_date")
          .eq("file_hash", fileHash)
          .limit(1)
          .maybeSingle();
        if (sameFile) {
          const proceed = await confirmDialog(
            `Filen är redan inläst som "${(sameFile as any).file_name}" (${(sameFile as any).report_date}). Läsa in igen?`,
          );
          if (!proceed) return;
        }

        const ext = file.name.split(".").pop();
        const path = `${crypto.randomUUID()}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from("purchase-documents")
          .upload(path, file, { contentType: file.type });
        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage.from("purchase-documents").getPublicUrl(path);
        const fileUrl = urlData.publicUrl;

        const { data: report, error: reportError } = await supabase
          .from("purchase_reports")
          .insert({ file_name: file.name, file_url: fileUrl, status: "Bearbetar", report_date: format(new Date(), "yyyy-MM-dd"), file_hash: fileHash } as any)
          .select()
          .single();
        if (reportError) throw reportError;
        createdReportId = report.id;
        setSelectedReportId(report.id);

        queryClient.invalidateQueries({ queryKey: ["purchase-reports"] });

        await parseIntoReport(report.id, fileUrl, fileHash);
      } catch (err: any) {
        console.error(err);
      } finally {
        setUploading(false);
        e.target.value = "";
      }
    },
    [parseIntoReport],
  );

  const currentIdx = reports.findIndex((r) => r.id === selectedReportId);
  const goPrev = () => { if (currentIdx > 0) setSelectedReportId(reports[currentIdx - 1].id); };
  const goNext = () => { if (currentIdx < reports.length - 1) setSelectedReportId(reports[currentIdx + 1].id); };

  const selectedLines = useMemo(
    () => allLines.filter((l) => l.report_id === selectedReportId),
    [allLines, selectedReportId],
  );

  // Ett spärrat läge ska alltid säga vad man gör åt det: här räknas exakt vad
  // som hindrar "Bokför inleverans" och vilka rader det gäller.
  const postBlock = useMemo(() => {
    if (!selectedReport) {
      const only = reports.length === 1 ? reports[0] : null;
      return {
        text: only
          ? `Ingen rapport är vald — välj ${only.display_name || only.file_name}`
          : "Ingen rapport är vald — klicka på en följesedel i dokumentlistan till höger",
        action: only ? { label: "Välj rapporten", id: only.id } : null,
        lineIds: [] as string[],
      };
    }
    if (selectedLines.length === 0) {
      return { text: "Rapporten saknar rader", action: null, lineIds: [] as string[] };
    }
    const missingProduct = selectedLines.filter((l) => !l.product_id);
    if (missingProduct.length > 0) {
      return {
        text: `${missingProduct.length} ${missingProduct.length === 1 ? "rad" : "rader"} saknar produktkoppling`,
        action: null,
        lineIds: missingProduct.map((l) => l.id),
      };
    }
    return null;
  }, [selectedReport, selectedLines, reports]);

  // Icke-blockerande varningar, visade när knappen är klickbar.
  const postWarnings = useMemo(() => {
    if (postBlock || !selectedReport) return [] as string[];
    const w: string[] = [];
    const noLot = selectedLines.filter((l) => plausibleLots(l as any).length === 0);
    if (noLot.length > 0) w.push(`Partinummer saknas på ${noLot.length} ${noLot.length === 1 ? "rad" : "rader"}`);
    const zero = selectedLines.filter((l) => !l.unit_price);
    if (zero.length > 0) w.push(`${zero.length} ${zero.length === 1 ? "rad" : "rader"} har nollpris och måste bekräftas i dialogen`);
    return w;
  }, [postBlock, selectedReport, selectedLines]);

  /**
   * Godkännande och bokföring är ett steg sedan MERGED_POSTING_SINCE. Sedlar
   * som skapades före den tidpunkten och aldrig bokfördes är eftersläpning
   * ("legacy"). Nyare sedlar som saknar bokföring har fått rutan stängd i
   * förtid ("resume"). Bokförda sedlar visar ingen knapp alls.
   */
  const MERGED_POSTING_SINCE = "2026-08-08T13:30:00Z";
  const postingMode: "hidden" | "legacy" | "resume" = useMemo(() => {
    if (!selectedReport) return "hidden";
    const r = selectedReport as any;
    if (r.posted_at || r.status !== "Godkänd") return "hidden";
    return new Date(r.created_at) < new Date(MERGED_POSTING_SINCE) ? "legacy" : "resume";
  }, [selectedReport]);


  const grandTotal = allLines.reduce((s, l) => s + (l.line_total ?? 0), 0);

  // Spärrade grundprodukter kan inte läggas till på en inleverans.
  const searchedProducts = products.filter(
    (p: any) =>
      p.purchasable !== false &&
      p.active !== false &&
      searchQuery.length > 0 &&
      p.name.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <div className="flex h-[calc(100vh-4rem)] min-w-0 flex-col">
      <CopyPurchaseReportsButton />
      <ResizablePanelGroup direction="horizontal" className="min-h-0 flex-1 rounded-lg border">
        {/* LEFT: Product list */}
        <ResizablePanel defaultSize={70} minSize={35}>
          <div className="flex flex-col h-full">
            <div className="flex items-center justify-between p-4 border-b">
              <div>
                <h1 className="text-xl font-bold">Inköpsrapportering</h1>
                <p className="text-muted-foreground text-xs">
                  Totalt: <span className="font-semibold text-foreground">{grandTotal.toLocaleString("sv-SE", { minimumFractionDigits: 2 })} kr</span>
                  {" · "}{allLines.length} rader
                  {" · "}{lockedReports.length} bekräftade
                </p>
              </div>
              <div className="flex items-start gap-2">
                {/* Bokföringen sker vid godkännandet. Knappen visas i två
                    tydligt märkta undantagslägen: äldre sedlar från tiden före
                    sammanslagningen, och nya sedlar där rutan stängdes innan
                    partierna bokfördes. */}
                {postingMode !== "hidden" && (
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                      {postingMode === "legacy"
                        ? "Äldre följesedel — bokfördes inte vid godkännandet"
                        : "Bokföringen är inte klar — öppna den igen"}
                    </span>
                    <Button
                      variant="default"
                      size="sm"
                      className="gap-1.5 h-8 text-xs"
                      disabled={!!postBlock}
                      onClick={() => setPostOpen(true)}
                    >
                      <PackageCheck className="h-3.5 w-3.5" />
                      {postingMode === "legacy" ? "Bokför inleverans" : "Fortsätt bokföringen"}
                    </Button>
                    {postingMode === "legacy" && !postBlock && (
                      <p className="text-[11px] text-muted-foreground max-w-[280px] text-right leading-tight">
                        Den här sedeln godkändes innan godkännande och bokföring slogs ihop. Bokför
                        partierna här en gång, sedan sköts det automatiskt.
                      </p>
                    )}
                    {postBlock ? (
                      <p className="text-[11px] text-amber-600 max-w-[280px] text-right leading-tight">
                        {postBlock.text}
                        {postBlock.action && (
                          <button
                            className="ml-1 underline hover:no-underline"
                            onClick={() => { setSelectedReportId(postBlock.action!.id); setDocExpanded(true); }}
                          >
                            {postBlock.action.label}
                          </button>
                        )}
                        {postBlock.lineIds.length > 0 && (
                          <button
                            className="ml-1 underline hover:no-underline"
                            onClick={() => {
                              setFocusLineId(postBlock.lineIds[0]);
                              document.querySelector(`[data-line-id="${postBlock.lineIds[0]}"]`)?.scrollIntoView({ block: "center" });
                            }}
                          >
                            Visa raderna
                          </button>
                        )}
                      </p>
                    ) : postWarnings.length > 0 ? (
                      <p className="text-[11px] text-muted-foreground max-w-[280px] text-right leading-tight">
                        {postWarnings.join(" · ")}
                      </p>
                    ) : null}
                  </div>
                )}

              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 h-8 text-xs"
                onClick={() => setMailOpen(true)}
              >
                <Mail className="h-3.5 w-3.5" />
                Mejlinlopp
              </Button>

              <Link to="/reports">
                <Button variant="outline" size="sm" className="gap-1.5 h-8 text-xs">
                  <Archive className="h-3.5 w-3.5" />
                  Arkiv
                  {(archivedCount ?? 0) > 0 && (
                    <Badge variant="secondary" className="ml-1 h-4 px-1.5 text-[10px] tabular-nums">
                      {archivedCount}
                    </Badge>
                  )}
                </Button>
              </Link>
              </div>

            </div>

            <Dialog open={mailOpen} onOpenChange={setMailOpen}>
              <DialogContent className="w-[96vw] max-w-[1100px] h-[88vh] max-h-[88vh] p-0 gap-0 overflow-hidden flex flex-col">
                <DialogHeader className="sr-only">
                  <DialogTitle>Mejlinlopp för leverantörsdokument</DialogTitle>
                </DialogHeader>
                <MailIntakePanel
                  onOpenReport={(id) => {
                    // Mejlinloppet ska stanna öppet efter attest så man kan
                    // fortsätta med nästa dokument i kön.
                    setSelectedReportId(id);
                  }}
                />

              </DialogContent>
            </Dialog>

            <PostIncomingDialog
              open={postOpen}
              onOpenChange={setPostOpen}
              report={selectedReport as any}
              lines={selectedLines as any}
              products={products as any}
            />

            {/* Search bar to add existing products + new product button */}
            <div className="flex items-center gap-2 px-4 py-2 border-b bg-muted/30">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchIdx(0);
                    setSearchOpen(e.target.value.length > 0);
                  }}
                  onFocus={() => { if (searchQuery.length > 0) setSearchOpen(true); }}
                  onBlur={() => { setTimeout(() => setSearchOpen(false), 200); }}
                  onKeyDown={(e) => {
                    const items = searchedProducts.slice(0, 20);
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      if (!searchOpen && items.length > 0) setSearchOpen(true);
                      setSearchIdx((i) => {
                        const next = Math.min(i + 1, items.length - 1);
                        setTimeout(() => document.querySelector(`[data-search-idx="${next}"]`)?.scrollIntoView({ block: "nearest" }), 0);
                        return next;
                      });
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setSearchIdx((i) => {
                        const next = Math.max(i - 1, 0);
                        setTimeout(() => document.querySelector(`[data-search-idx="${next}"]`)?.scrollIntoView({ block: "nearest" }), 0);
                        return next;
                      });
                    } else if (e.key === "Enter" && searchQuery.length > 0 && items.length > 0) {
                      e.preventDefault();
                      const item = items[Math.min(searchIdx, items.length - 1)];
                      if (item) addLineFromProduct.mutate(item);
                    } else if (e.key === "Escape") {
                      setSearchOpen(false);
                    }
                  }}
                  placeholder="Sök och lägg till produkt från produktlistan..."
                  className="pl-9 h-9 text-sm"
                />
                {searchOpen && searchQuery.length > 0 && (
                  <div className="absolute top-full left-0 right-0 z-50 mt-1 rounded-md border bg-popover shadow-md">
                    <div className="max-h-[300px] overflow-y-auto py-1">
                      {searchedProducts.length === 0 ? (
                        <div className="py-3 text-center">
                          <p className="text-sm text-muted-foreground mb-2">Ingen produkt hittad för "{searchQuery}"</p>
                          <Button
                            size="sm"
                            variant="outline"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setSearchOpen(false);
                              setNewProduct((p) => ({ ...p, name: searchQuery }));
                              setNewProductOpen(true);
                              setSearchQuery("");
                            }}
                          >
                            <PackagePlus className="h-4 w-4 mr-1" /> Skapa ny produkt
                          </Button>
                        </div>
                      ) : (
                        <>
                          <p className="px-2 py-1 text-xs font-medium text-muted-foreground">Produkter i systemet</p>
                          {searchedProducts.slice(0, 20).map((p, i) => (
                            <div
                              key={p.id}
                              data-search-idx={i}
                              className={`px-2 py-1.5 mx-1 rounded-sm cursor-pointer flex items-center justify-between ${i === searchIdx ? "bg-accent text-accent-foreground" : "hover:bg-muted"}`}
                              onMouseEnter={() => setSearchIdx(i)}
                              onMouseDown={(e) => { e.preventDefault(); addLineFromProduct.mutate(p); }}
                            >
                              <div className="flex flex-col flex-1">
                                <span className="text-sm font-medium">{p.name}</span>
                                <span className="text-xs text-muted-foreground">
                                  {p.sku} · {p.category} · {p.cost_price?.toLocaleString("sv-SE")} kr/{p.unit}
                                  {p.suppliers?.name ? ` · ${p.suppliers.name}` : ""}
                                </span>
                              </div>
                              <Plus className="h-4 w-4 text-muted-foreground" />
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <Dialog open={newProductOpen} onOpenChange={setNewProductOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" variant="outline" className="shrink-0">
                    <PackagePlus className="h-4 w-4 mr-1" /> Ny produkt
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Skapa ny produkt</DialogTitle>
                  </DialogHeader>
                  <p className="text-sm text-muted-foreground">
                    Produkten finns inte i systemet. Fyll i uppgifterna för att skapa den och lägga till den i rapporten.
                  </p>
                  <div className="grid gap-3 py-2">
                    <div>
                      <Label>Produktnamn *</Label>
                      <Input value={newProduct.name} onChange={(e) => setNewProduct((p) => ({ ...p, name: e.target.value }))} placeholder="T.ex. Lax färsk" />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label>SKU</Label>
                        <Input value={newProduct.sku} onChange={(e) => setNewProduct((p) => ({ ...p, sku: e.target.value }))} placeholder="AUTO om tom" />
                      </div>
                      <div>
                        <Label>Kategori</Label>
                        <Input value={newProduct.category} onChange={(e) => setNewProduct((p) => ({ ...p, category: e.target.value }))} />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <Label>Enhet</Label>
                        <Select value={newProduct.unit} onValueChange={(v) => setNewProduct((p) => ({ ...p, unit: v }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="kg">kg</SelectItem>
                            <SelectItem value="st">st</SelectItem>
                            <SelectItem value="l">l</SelectItem>
                            <SelectItem value="förp">förp</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label>Inköpspris</Label>
                        <NumberField className="h-10 text-left font-sans" value={newProduct.cost_price} onValueChange={(raw) => setNewProduct((p) => ({ ...p, cost_price: raw.replace(",", ".") }))} />
                      </div>
                      <div>
                        <Label>Grossistpris</Label>
                        <NumberField className="h-10 text-left font-sans" value={newProduct.wholesale_price} onValueChange={(raw) => setNewProduct((p) => ({ ...p, wholesale_price: raw.replace(",", ".") }))} />
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <DialogClose asChild><Button variant="outline">Avbryt</Button></DialogClose>
                    <Button onClick={() => createProductAndAdd.mutate()} disabled={!newProduct.name.trim() || createProductAndAdd.isPending}>
                      {createProductAndAdd.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
                      Skapa & lägg till
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>

            {/* Sort/filter row */}
            {allLines.length > 0 && (
              <div className="flex items-center gap-2 px-3 py-2 border-b">
                <span className="text-xs text-muted-foreground shrink-0">Filtrera:</span>
                <Select value={filterSupplier} onValueChange={setFilterSupplier}>
                  <SelectTrigger className="h-7 text-xs w-[160px]"><SelectValue placeholder="Leverantör" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Alla leverantörer</SelectItem>
                    {uniqueSuppliers.map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={filterCategory} onValueChange={setFilterCategory}>
                  <SelectTrigger className="h-7 text-xs w-[160px]"><SelectValue placeholder="Kategori" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Alla kategorier</SelectItem>
                    {uniqueCategories.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {(filterSupplier !== "all" || filterCategory !== "all") && (
                  <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => { setFilterSupplier("all"); setFilterCategory("all"); }}>
                    Rensa filter
                  </Button>
                )}
                <span className="text-xs text-muted-foreground ml-auto">{filteredLines.length} av {allLines.length} rader</span>
              </div>
            )}

            <ScrollArea className="flex-1">
              {allLines.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 px-6 text-center gap-4">
                  <Archive className="h-10 w-10 text-muted-foreground/40" />
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-foreground">Inga aktiva rapporter idag</p>
                    <p className="text-xs text-muted-foreground max-w-md">
                      Rapporter flyttas automatiskt till arkivet kl 00:01 dagen efter sitt rapportdatum.
                      Ladda upp en följesedel till höger eller sök efter produkter ovan för att börja en ny rapport.
                    </p>
                  </div>
                  {(archivedCount ?? 0) > 0 && (
                    <div className="border rounded-md p-3 bg-muted/20 text-left w-full max-w-md space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Arkiverade rapporter</span>
                        <span className="font-semibold text-foreground tabular-nums">{archivedCount}</span>
                      </div>
                      {latestArchived && (
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">Senaste tillagd</span>
                          <span className="font-mono tabular-nums text-foreground">
                            {fmtDate(new Date(latestArchived.created_at), "d MMM yyyy HH:mm", { locale: svLocale })}
                          </span>
                        </div>
                      )}
                      {latestArchived && (
                        <div className="text-xs text-muted-foreground truncate">
                          {latestArchived.display_name || latestArchived.file_name}
                        </div>
                      )}
                      <Link to="/reports" className="block">
                        <Button variant="outline" size="sm" className="w-full h-7 text-xs gap-1.5">
                          <Archive className="h-3 w-3" />
                          Öppna arkivet
                        </Button>
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  {/* Unlocked reports first */}
                  {unlockedReports.map((report) => (
                    <ReportSection
                      key={report.id}
                      report={report}
                      lines={groupedByReport.get(report.id) || []}
                      products={products}
                      suppliers={suppliers}
                      reports={reports}
                      onUpdateLine={(id, updates) => updateLine.mutate({ id, ...updates } as any)}
                      onDeleteLine={(id) => deleteLine.mutate(id)}
                      onViewDocument={(reportId) => { setSelectedReportId(reportId); setDocExpanded(true); setZoom(1); }}
                      onSelect={(reportId) => setSelectedReportId(reportId)}
                      entityCurrency={entityCurrency}
                      onConfirm={(reportId, fx) => confirmReport.mutate({ reportId, fx })}
                      onUnlock={(reportId) => unlockReport.mutate(reportId)}
                      onRenameReport={(id, name) => renameReport.mutate({ id, name })}
                      onUpdateReportDate={(id, date) => updateReportDate.mutate({ id, date })}
                      focusLineId={focusLineId}
                      onQtyFocused={() => setFocusLineId(null)}
                    />
                  ))}

                  {/* Locked/confirmed reports */}
                  {lockedReports.length > 0 && unlockedReports.length > 0 && (
                    <div className="px-3 py-1.5 bg-muted/30 border-y">
                      <span className="text-xs font-medium text-muted-foreground">Bekräftade inköp</span>
                    </div>
                  )}
                  {lockedReports.map((report) => (
                    <ReportSection
                      key={report.id}
                      report={report}
                      lines={groupedByReport.get(report.id) || []}
                      products={products}
                      suppliers={suppliers}
                      reports={reports}
                      onUpdateLine={(id, updates) => updateLine.mutate({ id, ...updates } as any)}
                      onDeleteLine={(id) => deleteLine.mutate(id)}
                      onViewDocument={(reportId) => { setSelectedReportId(reportId); setDocExpanded(true); setZoom(1); }}
                      onSelect={(reportId) => setSelectedReportId(reportId)}
                      entityCurrency={entityCurrency}
                      onConfirm={(reportId, fx) => confirmReport.mutate({ reportId, fx })}
                      onUnlock={(reportId) => unlockReport.mutate(reportId)}
                      onRenameReport={(id, name) => renameReport.mutate({ id, name })}
                      onUpdateReportDate={(id, date) => updateReportDate.mutate({ id, date })}
                      focusLineId={focusLineId}
                      onQtyFocused={() => setFocusLineId(null)}
                    />
                  ))}
                </div>
              )}
            </ScrollArea>
          </div>
        </ResizablePanel>

        <ResizableHandle withHandle />

        {/* RIGHT: Document viewer */}
        <ResizablePanel defaultSize={30} minSize={20}>
          <div className="flex flex-col h-full">
            {/* Upload bar */}
            <div className="flex items-center justify-between p-3 border-b gap-2">
              <span className="text-sm font-medium">Dokument</span>
              <label>
                <Input type="file" accept="image/*,application/pdf" className="hidden" onChange={handleFileUpload} disabled={uploading || parsing} />
                <Button asChild size="sm" variant="outline" disabled={uploading || parsing}>
                  <span className="cursor-pointer">
                    {uploading || parsing ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Upload className="h-4 w-4 mr-1" />}
                    {parsing ? "Extraherar..." : "Ladda upp"}
                  </span>
                </Button>
              </label>
            </div>

            <ScrollArea className="flex-1">
              {reportsLoading ? (
                <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
              ) : reports.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full py-16 text-center px-6">
                  <FileText className="h-12 w-12 text-muted-foreground/40 mb-3" />
                  <p className="text-muted-foreground text-sm">Ladda upp en bild eller PDF av en följesedel för att komma igång</p>
                </div>
              ) : (
                <div>
                  {reports.map((r) => {
                    const isSelected = selectedReportId === r.id;
                    const isExpanded = isSelected && docExpanded;
                    return (
                      <div key={r.id} className="border-b last:border-b-0">
                        {/* Collapsible header */}
                        <div
                          className={`flex items-center gap-2 px-3 py-2.5 cursor-pointer transition-colors ${
                            isExpanded ? "bg-accent/50" : "hover:bg-muted/40"
                          }`}
                          onClick={() => {
                            if (isSelected) {
                              setDocExpanded(!docExpanded);
                            } else {
                              setSelectedReportId(r.id);
                              setDocExpanded(true);
                              setZoom(1);
                            }
                          }}
                        >
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
                          ) : (
                            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                          )}
                          <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          <span className="font-medium text-sm truncate flex-1">{r.file_name}</span>
                          <Badge
                            variant={r.status === "Godkänd" ? "default" : r.status === "Klar" ? "secondary" : "outline"}
                            className={`text-[10px] shrink-0 ${r.status === "Godkänd" ? "bg-primary/10 text-primary border-primary/20" : ""}`}
                          >
                            {r.status === "Godkänd" && <Lock className="h-3 w-3 mr-0.5" />}
                            {r.status}
                          </Badge>
                          {["Fel", "Bearbetar", "Inga produkter hittades"].includes(r.status) && r.file_url && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 shrink-0"
                              title="Läs in dokumentet igen"
                              disabled={parsing}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedReportId(r.id);
                                parseIntoReport(r.id, r.file_url, (r as any).file_hash ?? undefined).catch(() => {});
                              }}
                            >
                              <RefreshCw className={`h-3.5 w-3.5 ${parsing ? "animate-spin" : ""}`} />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 shrink-0"
                            title={
                              (r as any).posted_at
                                ? "Bokförd följesedel kan inte raderas — lås upp den först"
                                : "Radera följesedeln"
                            }
                            disabled={Boolean((r as any).posted_at)}
                            onClick={async (e) => {
                              e.stopPropagation();
                              if ((r as any).posted_at) {
                                toast({
                                  title: "Bokförd följesedel",
                                  description:
                                    "Lås upp rapporten först — då motbokas partierna innan den kan raderas.",
                                  variant: "destructive",
                                });
                                return;
                              }
                              if (
                                await confirmDialog(
                                  `Radera ${r.display_name || r.file_name}? Raderna försvinner. Åtgärden kan inte ångras.`,
                                )
                              ) {
                                deleteReport.mutate(r.id);
                              }
                            }}
                          >
                            <Trash2 className="h-3 w-3 text-destructive" />
                          </Button>

                        </div>

                        {r.file_url && (
                          <div className="px-3 pb-2">
                            <PrintPurchaseDocumentButton reportId={r.id} fileUrl={r.file_url} fileName={r.file_name} />
                          </div>
                        )}

                        {/* Expanded document viewer */}
                        {isExpanded && (
                          <div className="border-t bg-background">
                            {r.file_url && (
                              <div className="flex flex-wrap justify-center px-3 py-2">
                                <PrintPurchaseDocumentButton reportId={r.id} fileUrl={r.file_url} fileName={r.file_name} />
                              </div>
                            )}
                            {/* Zoom controls */}
                            <div className="flex items-center justify-center gap-1 py-1.5 border-b bg-muted/20">
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setZoom((z) => Math.max(0.25, z - 0.25))}>
                                <ZoomOut className="h-3.5 w-3.5" />
                              </Button>
                              <span className="text-xs w-10 text-center text-muted-foreground">{Math.round(zoom * 100)}%</span>
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setZoom((z) => Math.min(4, z + 0.25))}>
                                <ZoomIn className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setZoom(1)}>
                                <RotateCcw className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                            <div className="p-4">
                              <DocumentMagnifier>
                                {r.file_url ? (
                                  <PurchaseDocPreview
                                    reportId={r.id}
                                    fileName={r.file_name}
                                    zoom={zoom}
                                  />
                                ) : (
                                  <p className="text-sm text-muted-foreground text-center py-8">Inget dokument kopplat</p>
                                )}
                              </DocumentMagnifier>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}

function PurchaseDocPreview({ reportId, fileName, zoom }: { reportId: string; fileName: string; zoom: number }) {
  const { data: signed, error } = useQuery({
    queryKey: ["purchase-document-url", reportId],
    queryFn: () => getPurchaseDocumentUrl(reportId),
    staleTime: 240000,
    gcTime: 240000,
  });
  if (error) return <p role="alert" className="text-sm text-destructive text-center py-8">{error instanceof Error ? error.message : "Dokumentet kunde inte öppnas."}</p>;
  if (!signed) {
    return <p className="text-sm text-muted-foreground text-center py-8">Laddar dokument…</p>;
  }
  if (fileName.toLowerCase().endsWith(".pdf")) {
    return <PdfViewer url={signed} zoom={zoom} />;
  }
  return (
    <div className="flex justify-center">
      <img
        src={signed}
        alt={fileName}
        className="rounded-md shadow-sm max-w-full"
        style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}
        draggable={false}
       loading="lazy" decoding="async" />
    </div>
  );
}
