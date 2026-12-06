import { useState, useMemo } from "react";
import { useProductsWithChildren, useUpdateProduct } from "@/hooks/useProducts";
import { useCategories } from "@/hooks/useCategories";
import { usePriceHistory } from "@/hooks/usePriceHistory";
import { useSite } from "@/contexts/SiteContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { Check, ChevronDown, ChevronRight, DollarSign, History, Layers, Search, Store, X } from "lucide-react";
import { format } from "date-fns";
import SavedPriceLists from "@/components/SavedPriceLists";
import StockPricePoster from "@/components/pricing/StockPricePoster";
import { ReferencePricesPanel } from "@/components/pricing/ReferencePricesPanel";
import PricingRulesPanel from "@/components/pricing/PricingRulesPanel";
import TierPricingPanel from "@/components/pricing/TierPricingPanel";
import TierMarginOverview from "@/components/pricing/TierMarginOverview";
import { effectiveCost, COST_SOURCE_LABEL } from "@/lib/effectiveCost";
import { ButiksprisPanel } from "@/components/pricing/ButiksprisPanel";

interface InlineEdit {
  /** Manuellt reservpris (products.cost_price). */
  cost_price: number;
  /** Gällande pris som marginalen räknas mot (dagspris om aktivt, annars reservpris). */
  basis: number;
  basisSource: "day_price" | "cost_price";
  wholesale_price: number;
  margin: number;
}

interface ShopInlineEdit {
  retail_price: number;
  margin: number;
}

export default function Pricing() {
  const { data: products = [], allProducts = [], isLoading } = useProductsWithChildren();
  const { data: categories = [] } = useCategories();
  const { site } = useSite();
  const isShop = site === "shop";
  const updateProduct = useUpdateProduct();

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [editProduct, setEditProduct] = useState<any>(null);
  const [editPrices, setEditPrices] = useState({ cost_price: 0, wholesale_price: 0, retail_suggested: 0 });
  const [reason, setReason] = useState("");
  const [historyProduct, setHistoryProduct] = useState<string | null>(null);
  const [expandedProducts, setExpandedProducts] = useState<Set<string>>(new Set());

  const [inlineEdits, setInlineEdits] = useState<Record<string, InlineEdit>>({});
  const [shopInlineEdits, setShopInlineEdits] = useState<Record<string, ShopInlineEdit>>({});

  const calcMargin = (cost: number, price: number) => {
    if (price === 0) return 0;
    return Math.round(((price - cost) / price) * 100);
  };

  const calcShopMargin = (wholesale: number, retail: number) => {
    if (retail === 0) return 0;
    return Math.round(((retail - wholesale) / retail) * 100);
  };

  const toggleExpand = (id: string) => {
    setExpandedProducts(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const startShopInlineEdit = (p: any) => {
    setShopInlineEdits((prev) => ({
      ...prev,
      [p.id]: {
        retail_price: Number(p.retail_suggested || 0),
        margin: calcShopMargin(Number(p.wholesale_price), Number(p.retail_suggested || 0)),
      },
    }));
  };

  const cancelShopInlineEdit = (id: string) => {
    setShopInlineEdits((prev) => { const next = { ...prev }; delete next[id]; return next; });
  };

  const updateShopRetailPrice = (id: string, retail: number, wholesalePrice: number) => {
    setShopInlineEdits((prev) => ({
      ...prev,
      [id]: { retail_price: retail, margin: calcShopMargin(wholesalePrice, retail) },
    }));
  };

  const updateShopMargin = (id: string, margin: number, wholesalePrice: number) => {
    const retail = margin >= 100 ? 0 : Number((wholesalePrice / (1 - margin / 100)).toFixed(2));
    setShopInlineEdits((prev) => ({
      ...prev,
      [id]: { retail_price: retail, margin },
    }));
  };

  const saveShopInlineEdit = (p: any) => {
    const edit = shopInlineEdits[p.id];
    if (!edit) return;
    updateProduct.mutate(
      { id: p.id, cost_price: p.cost_price, wholesale_price: p.wholesale_price, retail_suggested: edit.retail_price, reason: "Butik prisändring" },
      { onSuccess: () => { toast({ title: "Pris uppdaterat", description: `${p.name} sparad.` }); cancelShopInlineEdit(p.id); } }
    );
  };

  const startInlineEdit = (p: any) => {
    const eff = effectiveCost(p);
    setInlineEdits((prev) => ({
      ...prev,
      [p.id]: {
        cost_price: Number(p.cost_price),
        basis: eff.value,
        basisSource: eff.source,
        wholesale_price: Number(p.wholesale_price),
        margin: calcMargin(eff.value, Number(p.wholesale_price)),
      },
    }));
  };

  const cancelInlineEdit = (id: string) => {
    setInlineEdits((prev) => { const next = { ...prev }; delete next[id]; return next; });
  };

  const updateInlineCost = (id: string, cost: number) => {
    setInlineEdits((prev) => {
      const current = prev[id];
      if (!current) return prev;
      const m = current.margin;
      // Dagspris styr kalkylen när det finns — reservpriset ändrar då inte utpriset.
      const basis = current.basisSource === "day_price" ? current.basis : cost;
      return { ...prev, [id]: { ...current, cost_price: cost, basis, margin: m, wholesale_price: Number((basis / (1 - m / 100)).toFixed(2)) } };
    });
  };

  const updateInlineWholesale = (id: string, wholesale: number) => {
    setInlineEdits((prev) => {
      const current = prev[id];
      if (!current) return prev;
      return { ...prev, [id]: { ...current, wholesale_price: wholesale, margin: calcMargin(current.basis, wholesale) } };
    });
  };

  const updateInlineMargin = (id: string, margin: number) => {
    setInlineEdits((prev) => {
      const current = prev[id];
      if (!current) return prev;
      return { ...prev, [id]: { ...current, margin, wholesale_price: Number((current.basis / (1 - margin / 100)).toFixed(2)) } };
    });
  };

  const saveInlineEdit = (p: any) => {
    const edit = inlineEdits[p.id];
    if (!edit) return;
    updateProduct.mutate(
      { id: p.id, cost_price: edit.cost_price, wholesale_price: edit.wholesale_price, retail_suggested: p.retail_suggested || 0, reason: "Inline prisändring" },
      { onSuccess: () => { toast({ title: "Pris uppdaterat", description: `${p.name} sparad.` }); cancelInlineEdit(p.id); } }
    );
  };

  const filtered = products.filter((p) => {
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase()) || p.sku.toLowerCase().includes(search.toLowerCase()) ||
      p.subproducts.some((sp: any) => sp.name.toLowerCase().includes(search.toLowerCase()));
    const matchCat = catFilter === "all" || p.category === catFilter;
    return matchSearch && matchCat;
  });

  const openEdit = (p: any) => {
    setEditProduct(p);
    setEditPrices({ cost_price: p.cost_price, wholesale_price: p.wholesale_price, retail_suggested: p.retail_suggested || 0 });
    setReason("");
  };

  const handleSave = () => {
    if (!editProduct) return;
    if (isShop) {
      updateProduct.mutate(
        { id: editProduct.id, cost_price: editProduct.cost_price, wholesale_price: editProduct.wholesale_price, retail_suggested: editPrices.retail_suggested, reason: reason || "Butiksprisändring" },
        { onSuccess: () => { toast({ title: "Försäljningspris uppdaterat", description: `${editProduct.name} har fått nytt försäljningspris.` }); setEditProduct(null); } }
      );
    } else {
      updateProduct.mutate(
        { id: editProduct.id, ...editPrices, reason: reason || "Manuell ändring" },
        { onSuccess: () => { toast({ title: "Pris uppdaterat", description: `${editProduct.name} har fått nya priser.` }); setEditProduct(null); } }
      );
    }
  };

  const getAggregated = (p: any) => {
    if (!p.subproducts || p.subproducts.length === 0) return null;
    return {
      cost_price: p.subproducts.reduce((s: number, sp: any) => s + effectiveCost(sp).value, 0),
      wholesale_price: p.subproducts.reduce((s: number, sp: any) => s + Number(sp.wholesale_price), 0),
      retail_suggested: p.subproducts.reduce((s: number, sp: any) => s + Number(sp.retail_suggested || 0), 0),
    };
  };

  const renderPricingRow = (p: any, isSubproduct: boolean = false) => {
    const hasChildren = p.subproducts && p.subproducts.length > 0;
    const isExpanded = expandedProducts.has(p.id);
    const agg = hasChildren ? getAggregated(p) : null;
    const isAggregatedParent = hasChildren; // parent with subs shows aggregated, not editable inline

    const costVal = inlineEdits[p.id]?.cost_price ?? Number(p.cost_price);
    const wholesaleVal = inlineEdits[p.id]?.wholesale_price ?? Number(p.wholesale_price);
    const eff = effectiveCost(p);
    const marginVal = inlineEdits[p.id]?.margin ?? calcMargin(eff.value, Number(p.wholesale_price));
    const hasChanges = !!inlineEdits[p.id] && (
      inlineEdits[p.id].cost_price !== Number(p.cost_price) ||
      inlineEdits[p.id].wholesale_price !== Number(p.wholesale_price)
    );

    const shopRetailVal = shopInlineEdits[p.id]?.retail_price ?? Number(p.retail_suggested || 0);
    const shopMarginVal = shopInlineEdits[p.id]?.margin ?? calcShopMargin(Number(p.wholesale_price), Number(p.retail_suggested || 0));
    const shopHasChanges = !!shopInlineEdits[p.id] && (
      shopInlineEdits[p.id].retail_price !== Number(p.retail_suggested || 0)
    );

    return (
      <TableRow key={p.id} className={`h-9 ${isSubproduct ? "bg-muted/10" : ""}`}>
        <TableCell className="py-1 font-medium">
          <div className="flex items-center gap-1.5">
            {!isSubproduct && hasChildren && (
              <button onClick={() => toggleExpand(p.id)} className="p-0.5 rounded hover:bg-muted">
                {isExpanded ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
              </button>
            )}
            {isSubproduct && <span className="ml-5 text-muted-foreground">└</span>}
            {!isSubproduct && !hasChildren && <span className="w-5" />}
            <span className={isSubproduct ? "text-muted-foreground" : ""}>{p.name}</span>
            {hasChildren && <Badge variant="secondary" className="text-[9px] px-1 py-0 ml-1"><Layers className="h-2.5 w-2.5 mr-0.5 inline" />{p.subproducts.length}</Badge>}
          </div>
        </TableCell>
        <TableCell className="py-1 text-muted-foreground">{p.sku}</TableCell>
        <TableCell className="py-1"><Badge variant="outline">{p.category}</Badge></TableCell>

        {/* Cost price */}
        {!isShop && (
          <TableCell className="py-1 text-right">
            {isAggregatedParent ? (
              <span className="font-medium text-foreground">{agg!.cost_price.toFixed(2)}</span>
            ) : (
              <Input
                type="number"
                inputMode="decimal" value={costVal}
                onFocus={(e) => { if (!inlineEdits[p.id]) startInlineEdit(p); e.target.select(); }}
                onChange={(e) => updateInlineCost(p.id, Number(e.target.value))}
                onKeyDown={(e) => { if (e.key === "Enter") saveInlineEdit(p); }}
                className="h-7 w-24 text-right text-sm ml-auto border-transparent bg-transparent hover:border-input focus:border-input focus:bg-background"
              />
            )}
          </TableCell>
        )}

        {/* Wholesale price */}
        <TableCell className="py-1 text-right">
          {isAggregatedParent ? (
            <span className="font-medium text-foreground">{agg!.wholesale_price.toFixed(2)}</span>
          ) : !isShop ? (
            <Input
              type="number"
              inputMode="decimal" value={wholesaleVal}
              onFocus={(e) => { if (!inlineEdits[p.id]) startInlineEdit(p); e.target.select(); }}
              onChange={(e) => updateInlineWholesale(p.id, Number(e.target.value))}
              onKeyDown={(e) => { if (e.key === "Enter") saveInlineEdit(p); }}
              className="h-7 w-24 text-right text-sm ml-auto border-transparent bg-transparent hover:border-input focus:border-input focus:bg-background"
            />
          ) : (
            <span className="text-muted-foreground">{Number(p.wholesale_price).toFixed(2)} kr</span>
          )}
        </TableCell>

        {/* Retail / Rek. butik */}
        <TableCell className="py-1 text-right">
          {isAggregatedParent ? (
            <span className="text-muted-foreground">{agg!.retail_suggested.toFixed(2)}</span>
          ) : isShop ? (
            <Input
              type="number"
              inputMode="decimal" value={shopRetailVal}
              onFocus={(e) => { if (!shopInlineEdits[p.id]) startShopInlineEdit(p); e.target.select(); }}
              onChange={(e) => updateShopRetailPrice(p.id, Number(e.target.value), Number(p.wholesale_price))}
              onKeyDown={(e) => { if (e.key === "Enter") saveShopInlineEdit(p); }}
              className="h-7 w-24 text-right text-sm ml-auto border-transparent bg-transparent hover:border-input focus:border-input focus:bg-background"
            />
          ) : (
            <span>{Number(p.retail_suggested || 0).toFixed(2)} kr</span>
          )}
        </TableCell>

        {/* Margin */}
        <TableCell className="py-1 text-right">
          <div className="flex items-center justify-end gap-1">
            {isAggregatedParent ? (
              <span className="text-muted-foreground text-sm">
                {calcMargin(agg!.cost_price, agg!.wholesale_price)}%
              </span>
            ) : isShop ? (
              <Input
                type="number"
                inputMode="decimal" value={shopMarginVal}
                onFocus={(e) => { if (!shopInlineEdits[p.id]) startShopInlineEdit(p); e.target.select(); }}
                onChange={(e) => updateShopMargin(p.id, Number(e.target.value), Number(p.wholesale_price))}
                onKeyDown={(e) => { if (e.key === "Enter") saveShopInlineEdit(p); }}
                className="h-7 w-16 text-right text-sm border-transparent bg-transparent hover:border-input focus:border-input focus:bg-background"
              />
            ) : (
              <Input
                type="number"
                inputMode="decimal" value={marginVal}
                onFocus={(e) => { if (!inlineEdits[p.id]) startInlineEdit(p); e.target.select(); }}
                onChange={(e) => updateInlineMargin(p.id, Number(e.target.value))}
                onKeyDown={(e) => { if (e.key === "Enter") saveInlineEdit(p); }}
                className="h-7 w-16 text-right text-sm border-transparent bg-transparent hover:border-input focus:border-input focus:bg-background"
              />
            )}
            {!isAggregatedParent && <span className="text-xs text-muted-foreground">%</span>}
          </div>
          {!isAggregatedParent && !isShop && (
            <span
              className={`block text-[10px] ${eff.source === "day_price" ? "text-primary" : "text-muted-foreground"}`}
              title={
                eff.source === "day_price"
                  ? `Marginal och utpris räknas mot dagspriset ${eff.value.toFixed(2)} kr (${eff.lots} aktiva parti(er)).`
                  : `Inget aktivt dagspris — marginal och utpris räknas mot reservpriset ${eff.value.toFixed(2)} kr.`
              }
            >
              {COST_SOURCE_LABEL[eff.source]}
            </span>
          )}
        </TableCell>

        {/* Actions */}
        <TableCell className="py-1 text-right space-x-1">
          {!isShop && hasChanges && (
            <>
              <Button size="sm" variant="default" className="h-6 w-6 p-0" onClick={() => saveInlineEdit(p)} disabled={updateProduct.isPending}>
                <Check className="h-3.5 w-3.5" />
              </Button>
              <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => cancelInlineEdit(p.id)}>
                <X className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
          {isShop && shopHasChanges && (
            <>
              <Button size="sm" variant="default" className="h-6 w-6 p-0" onClick={() => saveShopInlineEdit(p)} disabled={updateProduct.isPending}>
                <Check className="h-3.5 w-3.5" />
              </Button>
              <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => cancelShopInlineEdit(p.id)}>
                <X className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
          {!isAggregatedParent && (
            <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => setHistoryProduct(p.id)}>
              <History className="h-3.5 w-3.5" />
            </Button>
          )}
        </TableCell>
      </TableRow>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Prissättning</h1>
        <p className="text-muted-foreground text-sm">
          {isShop
            ? "Hantera försäljningspriser för butiken. Grossistpris är fast."
            : "Hantera produktpriser, marginaler och prishistorik"}
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Sök produkt eller SKU..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={catFilter} onValueChange={setCatFilter}>
          <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Alla kategorier</SelectItem>
            {categories.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {!isShop && <ButiksprisPanel />}

      <PricingRulesPanel isShop={isShop} />

      {!isShop && <TierPricingPanel />}

      {!isShop && <TierMarginOverview />}

      <StockPricePoster />

      {isShop && <SavedPriceLists />}

      <ReferencePricesPanel />


      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            {isShop ? <Store className="h-5 w-5" /> : <DollarSign className="h-5 w-5" />}
            {isShop ? "Butikspriser" : "Produktpriser"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground py-8 text-center">Laddar...</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Produkt</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>Kategori</TableHead>
                    {!isShop && (
                      <TableHead
                        className="text-right"
                        title="Reservpris: manuellt inköpspris som bara används när produkten saknar aktivt dagspris."
                      >
                        Reservpris
                      </TableHead>
                    )}
                    <TableHead className="text-right">Grossistpris</TableHead>
                    <TableHead className="text-right">{isShop ? "Försäljningspris" : "Rek. butik"}</TableHead>
                    <TableHead className="text-right">Marginal</TableHead>
                    <TableHead className="text-right">Åtgärd</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((p) => {
                    const isExpanded = expandedProducts.has(p.id);
                    return (
                      <>
                        {renderPricingRow(p, false)}
                        {isExpanded && p.subproducts.map((sp: any) => renderPricingRow(sp, true))}
                      </>
                    );
                  })}
                  {filtered.length === 0 && (
                    <TableRow><TableCell colSpan={isShop ? 7 : 8} className="text-center text-muted-foreground py-8">Inga produkter hittades</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit dialog */}
      <Dialog open={!!editProduct} onOpenChange={(o) => !o && setEditProduct(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {isShop ? `Ändra försäljningspris – ${editProduct?.name}` : `Ändra pris – ${editProduct?.name}`}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {isShop ? (
              <>
                <div>
                  <Label className="text-muted-foreground">Grossistpris (kr) — fast</Label>
                  <Input type="number"
 inputMode="decimal" value={editProduct?.wholesale_price || 0} readOnly disabled className="bg-muted/50 cursor-not-allowed" />
                </div>
                <div>
                  <Label>Försäljningspris (kr)</Label>
                  <Input type="number"
 inputMode="decimal" value={editPrices.retail_suggested} onChange={(e) => setEditPrices((p) => ({ ...p, retail_suggested: Number(e.target.value) }))} />
                </div>
              </>
            ) : (
              <>
                <div>
                  <Label>Reservpris (kr)</Label>
                  <Input type="number"
 inputMode="decimal" value={editPrices.cost_price} onChange={(e) => {
                    const cost = Number(e.target.value);
                    setEditPrices((p) => ({ ...p, cost_price: cost, wholesale_price: Number((cost * 1.35).toFixed(2)) }));
                  }} />
                </div>
                <div>
                  <Label>Grossistpris (kr) <span className="text-muted-foreground text-xs">+35% auto</span></Label>
                  <Input type="number"
 inputMode="decimal" value={editPrices.wholesale_price} onChange={(e) => setEditPrices((p) => ({ ...p, wholesale_price: Number(e.target.value) }))} />
                </div>
                <div>
                  <Label>Rek. butikspris (kr)</Label>
                  <Input type="number"
 inputMode="decimal" value={editPrices.retail_suggested} onChange={(e) => setEditPrices((p) => ({ ...p, retail_suggested: Number(e.target.value) }))} />
                </div>
              </>
            )}
            <div>
              <Label>Anledning</Label>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Varför ändras priset?" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditProduct(null)}>Avbryt</Button>
            <Button onClick={handleSave} disabled={updateProduct.isPending}>Spara</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* History dialog */}
      <PriceHistoryDialog productId={historyProduct} onClose={() => setHistoryProduct(null)} />
    </div>
  );
}

function PriceHistoryDialog({ productId, onClose }: { productId: string | null; onClose: () => void }) {
  const { data: history = [] } = usePriceHistory(productId || "");
  if (!productId) return null;

  return (
    <Dialog open={!!productId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Prishistorik</DialogTitle></DialogHeader>
        {history.length === 0 ? (
          <p className="text-muted-foreground text-sm py-4 text-center">Ingen prishistorik</p>
        ) : (
          <div className="max-h-80 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Datum</TableHead>
                  <TableHead className="text-right">Inköp</TableHead>
                  <TableHead className="text-right">Grossist</TableHead>
                  <TableHead>Anledning</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((h: any) => (
                  <TableRow key={h.id}>
                    <TableCell className="text-sm">{h.created_at ? format(new Date(h.created_at), "yyyy-MM-dd") : "–"}</TableCell>
                    <TableCell className="text-right">{h.cost_price?.toFixed(2) ?? "–"}</TableCell>
                    <TableCell className="text-right">{h.wholesale_price?.toFixed(2) ?? "–"}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{h.reason || "–"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
