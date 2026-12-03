import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { useSearchParams } from "react-router-dom";
import { prepareUpload, COMPRESS_PHOTO, COMPRESS_AVATAR } from "@/lib/imageCompress";
import { ALLERGENS } from "@/lib/catering";
import { useTabs } from "@/contexts/TabsContext";

import {
  Plus,
  Search,
  Edit,
  Trash2,
  ChefHat,
  Package,
  Tag,
  Printer,
  ChevronRight,
  ChevronDown,
  Layers,
  Check,
  X,
  History,
  Clock,
  FileDown,
  Upload,
  Image as ImageIcon,
} from "lucide-react";
import { ProductPhotosGallery } from "@/components/products/ProductPhotos";
import ProductImportDialog from "@/components/products/ProductImportDialog";
import ProductStockFlow from "@/components/inventory/ProductStockFlow";
import PriceListDialog from "@/components/PriceListDialog";
import SavedPriceLists from "@/components/SavedPriceLists";
import { useSite } from "@/contexts/SiteContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ProductThumb } from "@/components/products/ProductThumb";
import { AllergenBadge } from "@/components/products/AllergenBadge";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { NumberField } from "@/components/ui/number-field";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { useProductsWithChildren, useAddSubproduct, useUpdateProduct } from "@/hooks/useProducts";
import { useCategories, useAddCategory } from "@/hooks/useCategories";
import { useProductFamilies, useCreateProductFamily } from "@/hooks/useProductFamilies";
import { usePriceHistory, useLatestPriceChanges } from "@/hooks/usePriceHistory";
import { SenastePrisandringar } from "@/components/ai/PrisUtkastPanel";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { useQuery } from "@tanstack/react-query";
import ContentDeclarations from "@/components/products/ContentDeclarations";
import ProductCompletion from "@/components/products/ProductCompletion";
import { DeclarationEditor } from "@/components/products/DeclarationEditor";
import { readDeclarations, type Declaration } from "@/lib/productDeclarations";
import BarcodeDisplay from "@/components/barcode/BarcodeDisplay";
import { generateEAN13 } from "@/lib/barcode";
import { format } from "date-fns";
import { fetchLatestBatchInfo, batchInfoLines } from "@/lib/labelData";
import {
  PRODUCT_CATEGORIES,
  generateSku,
  isDeprecatedCategory,
  productDisplayName,
  selectableCategories,
} from "@/lib/productCategories";
import ProductImageBulkUpload from "@/components/products/ProductImageBulkUpload";
import { effectiveCost, COST_SOURCE_LABEL } from "@/lib/effectiveCost";

const UNITS = ["KG", "ST", "L", "FÖRP"];
const PRODUCERS = ["Inköp", "Produktion", "Inköp/Produktion"];

// ── Shelf life helper ────────────────────────────────────────────────────────
function ShelfLifeBadge({ days, openDays }: { days: number | null; openDays?: number | null }) {
  if (!days) return <span className="text-[11px] text-muted-foreground/40 font-mono tabular-nums">–</span>;
  let color = "bg-emerald-500/10 text-emerald-700 border-emerald-500/20";
  if (days <= 3) color = "bg-destructive/10 text-destructive border-destructive/20";
  else if (days <= 7) color = "bg-amber-500/10 text-amber-700 border-amber-500/20";
  return (
    <Badge
      variant="outline"
      className={`text-[10px] gap-0.5 font-mono tabular-nums ${color}`}
      title={openDays ? `${days} d sluten / ${openDays} d öppnad` : `${days} d sluten förpackning`}
    >
      <Clock className="h-2.5 w-2.5" />
      {days}d{openDays ? ` / ${openDays}d` : ""}
    </Badge>
  );
}

// Parse any numeric input (accepts comma decimals) into a number.
function parseNumeric(v: number | string | null | undefined): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/\s/g, "").replace(",", "."));
  return Number.isNaN(n) ? null : n;
}

// Format a number consistently: always exactly 2 decimals, dot as decimal separator.
function fmtNum(v: number | string | null | undefined): string {
  const n = parseNumeric(v);
  if (n === null) return "–";
  return n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Right-aligned numeric cell input: shows formatted value when idle, raw value while editing. */
function NumCell({
  value,
  onChange,
  onEnter,
  onFocusStart,
  suffix,
  decimals = 2,
  muted,
  widthClass = "w-20",
}: {
  value: number;
  onChange: (n: number) => void;
  onEnter?: () => void;
  onFocusStart?: () => void;
  suffix?: string;
  decimals?: number;
  muted?: boolean;
  widthClass?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const display =
    decimals === 0
      ? `${Math.round(value || 0)}${suffix ?? ""}`
      : `${fmtNum(value)}${suffix ?? ""}`;
  return (
    <input
      type="text"
      inputMode="decimal"
      value={editing ? draft : display}
      onFocus={(e) => {
        onFocusStart?.();
        setDraft(String(value ?? ""));
        setEditing(true);
        requestAnimationFrame(() => e.target.select());
      }}
      onChange={(e) => {
        setDraft(e.target.value);
        const n = parseNumeric(e.target.value);
        onChange(n ?? 0);
      }}
      onBlur={() => setEditing(false)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          setEditing(false);
          onEnter?.();
        }
      }}
      className={`h-6 ${widthClass} ml-auto block rounded px-1 text-right !text-[11px] font-mono tabular-nums border border-transparent bg-transparent hover:border-input focus:border-input focus:bg-background focus:text-foreground focus:outline-none ${
        muted ? "text-muted-foreground/40" : "text-foreground"
      }`}
    />
  );
}


// Fixed, distinct color per category name (stable hash → palette index).
const CATEGORY_COLORS = [
  "bg-sky-500/15 text-sky-700 border-sky-500/30",
  "bg-emerald-500/15 text-emerald-700 border-emerald-500/30",
  "bg-amber-500/15 text-amber-700 border-amber-500/30",
  "bg-violet-500/15 text-violet-700 border-violet-500/30",
  "bg-rose-500/15 text-rose-700 border-rose-500/30",
  "bg-teal-500/15 text-teal-700 border-teal-500/30",
  "bg-indigo-500/15 text-indigo-700 border-indigo-500/30",
  "bg-orange-500/15 text-orange-700 border-orange-500/30",
  "bg-cyan-500/15 text-cyan-700 border-cyan-500/30",
  "bg-lime-500/15 text-lime-700 border-lime-500/30",
  "bg-fuchsia-500/15 text-fuchsia-700 border-fuchsia-500/30",
  "bg-blue-500/15 text-blue-700 border-blue-500/30",
];

function categoryColor(name: string | null | undefined): string {
  if (!name) return "bg-muted text-muted-foreground border-border";
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 100000;
  return CATEGORY_COLORS[h % CATEGORY_COLORS.length];
}

function CategoryBadge({ name }: { name: string | null | undefined }) {
  if (!name) return <span className="text-[11px] text-muted-foreground/40">–</span>;
  return (
    <span
      className={`inline-block rounded-none border px-1.5 py-[1px] text-[9px] font-medium leading-tight whitespace-nowrap ${categoryColor(name)}`}
    >
      {name}
    </span>
  );
}


interface InlineEdit {
  /** Manuellt reservpris (products.cost_price). */
  cost_price: number;
  /** Gällande pris som marginalen räknas mot (dagspris om aktivt, annars reservpris). */
  basis: number;
  basisSource: "day_price" | "cost_price";
  wholesale_price: number;
  margin: number;
}

export default function Products() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { site } = useSite();
  const isWholesale = site === "wholesale";
  const { data: products = [], allProducts = [], isLoading } = useProductsWithChildren();
  const { data: latestPriceMap } = useLatestPriceChanges();
  const { data: dbCategories = [] } = useCategories();
  const addCategory = useAddCategory();
  const addSubproduct = useAddSubproduct();
  const updateProduct = useUpdateProduct();
  const { switchTab } = useTabs();
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  /** Kommer man från en bild markeras varans rad en stund. */
  const [searchParams] = useSearchParams();
  const [contentView, setContentView] = useState(false);
  const [completionView, setCompletionView] = useState(false);
  const [declarationProduct, setDeclarationProduct] = useState<Declaration | null>(null);
  const [allergenConfirmation, setAllergenConfirmation] = useState(false);
  const declarations = useQuery({ queryKey: ["product-declarations"], queryFn: readDeclarations });
  useEffect(() => { if (searchParams.get("vy") === "innehall") setContentView(true); if (searchParams.get("vy") === "komplettering") setCompletionView(true); }, [searchParams]);
  const [markedId, setMarkedId] = useState<string | null>(null);
  useEffect(() => {
    const id = searchParams.get("markera");
    if (!id) return;
    setMarkedId(id);
    // Se till att raden verkligen syns: sök fram varan och fäll ut moderprodukten.
    const hit = (allProducts as any[]).find((x) => x.id === id);
    if (hit) {
      setFilterCategory("all");
      setSearch(hit.name);
      if (hit.parent_product_id) {
        setExpandedProducts((prev) => new Set(prev).add(hit.parent_product_id));
      }
    }
    const t = window.setTimeout(() => {
      document.getElementById(`produkt-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 350);
    const clear = window.setTimeout(() => setMarkedId(null), 8000);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(clear);
    };
  }, [searchParams, allProducts]);
  /** Detaljläge: visar sekundära kolumner (HS, producent, hållbarhet, EAN, marginal, rek. butikspris). */
  const [showDetails, setShowDetails] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [barcodePreview, setBarcodePreview] = useState<any>(null);
  const [addCategoryOpen, setAddCategoryOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [expandedProducts, setExpandedProducts] = useState<Set<string>>(new Set());
  const [subproductDialogOpen, setSubproductDialogOpen] = useState(false);
  const [subproductParentId, setSubproductParentId] = useState<string | null>(null);
  const [subForm, setSubForm] = useState({
    name: "",
    cost_price: "",
    wholesale_price: "",
    retail_suggested: "",
    weight_per_piece: "",
  });
  const { data: productFamilies = [] } = useProductFamilies();
  const createFamily = useCreateProductFamily();
  const [newFamilyName, setNewFamilyName] = useState("");
  const [historyProduct, setHistoryProduct] = useState<string | null>(null);
  const [priceListOpen, setPriceListOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [imageUploadOpen, setImageUploadOpen] = useState(false);

  // Inline price editing (wholesale only)
  const [inlineEdits, setInlineEdits] = useState<Record<string, InlineEdit>>({});

  const calcMargin = (cost: number, price: number) => {
    if (price === 0) return 0;
    return Math.round(((price - cost) / price) * 100);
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
    setInlineEdits((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const updateInlineCost = (id: string, cost: number) => {
    setInlineEdits((prev) => {
      const current = prev[id];
      if (!current) return prev;
      // Dagspris styr kalkylen när det finns — reservpriset ändrar då inte utpriset.
      const basis = current.basisSource === "day_price" ? current.basis : cost;
      return {
        ...prev,
        [id]: {
          ...current,
          cost_price: cost,
          basis,
          margin: current.margin,
          wholesale_price: Number((basis / (1 - current.margin / 100)).toFixed(2)),
        },
      };
    });
  };

  const updateInlineWholesale = (id: string, wholesale: number) => {
    setInlineEdits((prev) => {
      const current = prev[id];
      if (!current) return prev;
      return {
        ...prev,
        [id]: { ...current, wholesale_price: wholesale, margin: calcMargin(current.basis, wholesale) },
      };
    });
  };

  const updateInlineMargin = (id: string, margin: number) => {
    setInlineEdits((prev) => {
      const current = prev[id];
      if (!current) return prev;
      return {
        ...prev,
        [id]: { ...current, margin, wholesale_price: Number((current.basis / (1 - margin / 100)).toFixed(2)) },
      };
    });
  };


  const saveInlineEdit = (p: any) => {
    const edit = inlineEdits[p.id];
    if (!edit) return;
    updateProduct.mutate(
      {
        id: p.id,
        cost_price: edit.cost_price,
        wholesale_price: edit.wholesale_price,
        retail_suggested: p.retail_suggested || 0,
        reason: "Inline prisändring",
      },
      {
        onSuccess: () => {
          toast({ title: "Pris uppdaterat", description: `${p.name} sparad.` });
          cancelInlineEdit(p.id);
        },
      },
    );
  };

  /** Kategorier som kan väljas för nya produkter: de 12 kanoniska + egna, icke-utgångna kategorier. */
  const CATEGORIES = useMemo(() => {
    const extra = dbCategories
      .map((c) => c.name)
      .filter((n) => !isDeprecatedCategory(n));
    return selectableCategories(null, extra);
  }, [dbCategories]);

  /** Filtret får även visa utgångna kategorier som fortfarande finns på produkter. */
  const FILTER_CATEGORIES = useMemo(() => {
    const used = [...new Set(allProducts.map((p: any) => p.category).filter(Boolean))] as string[];
    return selectableCategories(null, [...dbCategories.map((c) => c.name), ...used]);
  }, [dbCategories, allProducts]);

  const [form, setFormState] = useState({
    name: "",
    category: "",
    unit: "KG",
    sku: "",
    hs_code: "",
    weight_per_piece: "",
    family_id: "",
    cost_price: "",
    wholesale_price: "",
    retail_suggested: "",
    origin: "",
    producer: "",
    is_production_item: false,
    dold_i_partnerfeed: false,
    shelf_life_days: "", // NEW
    shelf_life_open_days: "",
    image_url: "",
    latin_name: "",
    requires_processing: false,
    purchase_lead_days: "0",
    allergens: [] as string[],
    may_contain: [] as string[],
    allergens_checked: false,

  });

  const setField = (key: string, value: string) => {
    setFormState((f) => {
      const updated = { ...f, [key]: value };
      if (key === "cost_price" && value) {
        updated.wholesale_price = (Number(value) * 1.35).toFixed(2);
      }
      return updated;
    });
  };

  const filtered = products.filter((p) => {
    const matchSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase()) ||
      ((p as any).barcode || "").includes(search) ||
      p.subproducts.some((sp) => sp.name.toLowerCase().includes(search.toLowerCase()));
    const matchCat = filterCategory === "all" || p.category === filterCategory;
    return matchSearch && matchCat;
  });

  const toggleExpand = (id: string) => {
    setExpandedProducts((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const imageFileRef = useRef<HTMLInputElement>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const uploadProductImage = async (file: File) => {
    setUploadingImage(true);
    try {
      const prepared = await prepareUpload(file, COMPRESS_PHOTO);
      const key = `product-images/${(form.sku || "ny").replace(/[^a-zA-Z0-9-_]/g, "")}/${Date.now()}.${prepared.ext}`;
      const { error } = await supabase.storage
        .from("logos")
        .upload(key, prepared.file, { upsert: true, contentType: prepared.contentType });
      if (error) throw error;
      const { data } = supabase.storage.from("logos").getPublicUrl(key);
      setField("image_url", data.publicUrl);
    } catch (e) {
      toast({
        title: "Uppladdning misslyckades",
        description: e instanceof Error ? e.message : "Okänt fel",
        variant: "destructive",
      });
    } finally {
      setUploadingImage(false);
    }
  };

  const openAdd = () => {
    setAllergenConfirmation(false);
    setEditId(null);
    setFormState({
      name: "",
      category: "",
      unit: "KG",
      sku: "",
      hs_code: "",
      weight_per_piece: "",
      family_id: "",
      cost_price: "",
      wholesale_price: "",
      retail_suggested: "",
      origin: "",
      producer: "",
    is_production_item: false,
    dold_i_partnerfeed: false,
      shelf_life_days: "",
      shelf_life_open_days: "",
      image_url: "",
      latin_name: "",
      requires_processing: false,
      purchase_lead_days: "0",
      allergens: [],
      may_contain: [],
      allergens_checked: false,

    });
    setDialogOpen(true);
  };

  const openEdit = (p: any) => {
    setAllergenConfirmation(false);
    setEditId(p.id);
    setFormState({
      name: p.name,
      category: p.category,
      unit: p.unit,
      sku: p.sku,
      hs_code: p.hs_code || "",
      weight_per_piece: String(p.weight_per_piece || ""),
      family_id: (p as any).family_id || "",
      cost_price: String(p.cost_price || ""),
      wholesale_price: String(p.wholesale_price || ""),
      retail_suggested: String(p.retail_suggested || ""),
      origin: p.origin || "",
      producer: (p as any).producer || "",
      is_production_item: !!(p as any).is_production_item,
      dold_i_partnerfeed: !!(p as any).dold_i_partnerfeed,
      shelf_life_days: String((p as any).shelf_life_days || ""), // NEW
      shelf_life_open_days: String((p as any).shelf_life_open_days || ""),
      image_url: (p as any).image_url || "",
      latin_name: (p as any).latin_name || "",
      requires_processing: Boolean((p as any).requires_processing),
      purchase_lead_days: String((p as any).purchase_lead_days ?? 0),
      allergens: ((p as any).allergens || []) as string[],
      may_contain: ((p as any).may_contain || []) as string[],
      allergens_checked: Boolean((p as any).allergens_checked),

    });
    setDialogOpen(true);
  };

  const openAddSubproduct = (parentId: string) => {
    setSubproductParentId(parentId);
    setSubForm({ name: "", cost_price: "", wholesale_price: "", retail_suggested: "", weight_per_piece: "" });
    setSubproductDialogOpen(true);
  };

  const handleSaveSubproduct = () => {
    if (!subproductParentId || !subForm.name) return;
    const parent = products.find((p) => p.id === subproductParentId);
    if (!parent) return;
    addSubproduct.mutate(
      {
        parent_id: subproductParentId,
        name: subForm.name,
        sku: `${parent.sku}-SUB-${Date.now().toString(36)}`,
        category: parent.category,
        unit: parent.unit,
        cost_price: subForm.cost_price ? Number(subForm.cost_price) : 0,
        wholesale_price: subForm.wholesale_price ? Number(subForm.wholesale_price) : 0,
        retail_suggested: subForm.retail_suggested ? Number(subForm.retail_suggested) : 0,
        weight_per_piece: subForm.weight_per_piece ? Number(subForm.weight_per_piece) : 0,
      },
      {
        onSuccess: () => {
          toast({ title: "Delprodukt tillagd", description: subForm.name });
          setSubproductDialogOpen(false);
          setExpandedProducts((prev) => new Set(prev).add(subproductParentId!));
        },
        onError: (err: any) => toast({ title: "Fel", description: err.message, variant: "destructive" }),
      },
    );
  };

  const handleSave = async () => {
    if (!form.name || !form.category) return;
    const sku = form.sku || generateSku(form.category);
    const payload: any = {
      name: form.name,
      category: form.category,
      unit: form.unit,
      sku,
      hs_code: form.hs_code || null,
      weight_per_piece: form.weight_per_piece ? Number(form.weight_per_piece) : 0,
      family_id: form.family_id || null,
      origin: form.origin || null,
      producer: form.producer || null,
      is_production_item: !!form.is_production_item,
      dold_i_partnerfeed: !!(form as any).dold_i_partnerfeed,
      shelf_life_days: form.shelf_life_days ? Number(form.shelf_life_days) : null, // NEW
      shelf_life_open_days: form.shelf_life_open_days ? Number(form.shelf_life_open_days) : null,
      image_url: form.image_url.trim() || null,
      latin_name: form.latin_name.trim() || null,
      requires_processing: form.requires_processing,
      // 0 = köps samma dag som leverans, 1 = kokas/filéas och köps dagen innan.
      purchase_lead_days: Math.max(0, Number(form.purchase_lead_days) || 0),
      allergens: form.allergens || [],
      may_contain: form.may_contain || [],
      allergens_checked: allergenConfirmation ? true : form.allergens_checked,
      ...(allergenConfirmation ? { ingredients_checked_at: new Date().toISOString() } : {}),

    };

    if (editId) {
      const { error } = await supabase.from("products").update(payload).eq("id", editId);
      if (error) {
        toast({ title: "Fel", description: error.message, variant: "destructive" });
        return;
      }
      toast({ title: "Produkt uppdaterad", description: form.name });
    } else {
      payload.cost_price = form.cost_price ? Number(form.cost_price) : 0;
      payload.wholesale_price = form.wholesale_price ? Number(form.wholesale_price) : 0;
      payload.retail_suggested = form.retail_suggested ? Number(form.retail_suggested) : 0;
      const { error } = await supabase.from("products").insert(payload);
      if (error) {
        toast({ title: "Fel", description: error.message, variant: "destructive" });
        return;
      }
      toast({ title: "Produkt tillagd", description: form.name });
    }
    qc.invalidateQueries({ queryKey: ["products"] });
    setDialogOpen(false);
  };

  const handleAddCategory = () => {
    const name = newCategoryName.trim();
    if (!name) return;
    addCategory.mutate(name, {
      onSuccess: () => {
        toast({ title: "Kategori sparad", description: `"${name}" är nu tillgänglig.` });
        setNewCategoryName("");
        setAddCategoryOpen(false);
      },
      onError: (err: any) => {
        toast({
          title: "Fel",
          description: err.message?.includes("duplicate") ? "Kategorin finns redan." : err.message,
          variant: "destructive",
        });
      },
    });
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const { error } = await supabase.from("products").update({ active: false }).eq("id", deleteTarget.id);
    if (error) {
      toast({ title: "Fel", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Produkt borttagen", description: deleteTarget.name });
    qc.invalidateQueries({ queryKey: ["products"] });
    setDeleteTarget(null);
  };

  const generateBarcodeForProduct = async (productId: string) => {
    const existing = allProducts.filter((p: any) => (p as any).barcode).length;
    const barcode = generateEAN13("20", existing + 1);
    const { error } = await supabase.from("products").update({ barcode }).eq("id", productId);
    if (error) {
      toast({ title: "Fel", description: error.message, variant: "destructive" });
      return;
    }
    qc.invalidateQueries({ queryKey: ["products"] });
    toast({ title: "Streckkod genererad", description: barcode });
  };

  const generateAllBarcodes = async () => {
    const without = allProducts.filter((p: any) => !(p as any).barcode);
    if (without.length === 0) {
      toast({ title: "Alla har redan streckkoder" });
      return;
    }
    let seq = allProducts.filter((p: any) => (p as any).barcode).length + 1;
    for (const p of without) {
      const barcode = generateEAN13("20", seq++);
      await supabase.from("products").update({ barcode }).eq("id", p.id);
    }
    qc.invalidateQueries({ queryKey: ["products"] });
    toast({ title: "Klart!", description: `${without.length} streckkoder genererade` });
  };

  const printLabel = async (p: any) => {
    const infoMap = await fetchLatestBatchInfo([{ id: p.id, origin: p.origin }]);
    const infoLines = batchInfoLines(infoMap[p.id])
      .map((l) => `<div class="meta">${l}</div>`)
      .join("");
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html><head><title>Etikett</title>
      <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"><\/script>
      <style>body{font-family:Arial;text-align:center;padding:20px;} .name{font-size:14px;font-weight:bold;} .sku{font-size:10px;color:#666;} .meta{font-size:10px;color:#333;} .price{font-size:13px;font-weight:bold;margin-top:4px;} svg{max-width:200px;height:60px;}</style>
      </head><body>
      <div class="name">${productDisplayName(p.name, (p as any).latin_name)}</div><div class="sku">${p.sku}</div>
      ${infoLines}
      <svg id="bc"></svg>
      <div class="price">${Number(p.wholesale_price).toFixed(2)} kr/${p.unit}</div>
      <script>try{JsBarcode("#bc","${(p as any).barcode}",{format:"EAN13",width:2,height:50,displayValue:true,fontSize:12,margin:8})}catch(e){};setTimeout(()=>window.print(),400)<\/script>
      </body></html>`);
    w.document.close();
  };

  // Paraplyrader (produkter med varianter under sig) och icke-färskvaror ska inte räknas
  const SHELF_LIFE_EXEMPT_CATEGORIES = ["Emballage & Förbrukning", "Råvaror & Storhushåll"];
  const productsWithout = allProducts.filter(
    (p: any) =>
      p.active && !(p as any).barcode && !SHELF_LIFE_EXEMPT_CATEGORIES.includes(p.category),
  ).length;
  const parentIdsWithChildren = new Set(
    allProducts.map((p: any) => p.parent_product_id).filter(Boolean),
  );
  const productsMissingShelfLife = allProducts.filter(
    (p: any) =>
      p.active &&
      !p.shelf_life_days &&
      !parentIdsWithChildren.has(p.id) &&
      !SHELF_LIFE_EXEMPT_CATEGORIES.includes(p.category),
  ).length;


  const getAggregated = (p: any) => {
    if (!p.subproducts || p.subproducts.length === 0) return null;
    return {
      cost_price: p.subproducts.reduce((s: number, sp: any) => s + effectiveCost(sp).value, 0),
      wholesale_price: p.subproducts.reduce((s: number, sp: any) => s + Number(sp.wholesale_price), 0),
      retail_suggested: p.subproducts.reduce((s: number, sp: any) => s + Number(sp.retail_suggested || 0), 0),
      stock: p.subproducts.reduce((s: number, sp: any) => s + Number(sp.stock), 0),
    };
  };

  if (isLoading)
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96" />
      </div>
    );

  const renderProductRow = (p: any, isSubproduct: boolean = false, rowIndex: number = 0) => {
    const barcode = (p as any).barcode;
    const hasChildren = p.subproducts && p.subproducts.length > 0;
    const isExpanded = expandedProducts.has(p.id);
    const agg = hasChildren ? getAggregated(p) : null;
    const isAggregatedParent = hasChildren;
    const shelfLifeDays: number | null = (p as any).shelf_life_days || null;
    const shelfLifeOpenDays: number | null = (p as any).shelf_life_open_days || null;

    const costVal = inlineEdits[p.id]?.cost_price ?? Number(p.cost_price);
    const wholesaleVal = inlineEdits[p.id]?.wholesale_price ?? Number(p.wholesale_price);
    const eff = effectiveCost(p);
    const marginVal = inlineEdits[p.id]?.margin ?? calcMargin(eff.value, Number(p.wholesale_price));
    const hasChanges =
      !!inlineEdits[p.id] &&
      (inlineEdits[p.id].cost_price !== Number(p.cost_price) ||
        inlineEdits[p.id].wholesale_price !== Number(p.wholesale_price));

    return (
      <tr
        key={p.id}
        id={`produkt-${p.id}`}
        className={`border-b border-border/40 hover:bg-primary/20 transition-colors h-9 sm:h-16 ${
          markedId === p.id
            ? "bg-primary/25 ring-2 ring-primary"
            : isSubproduct
              ? "bg-muted/10"
              : rowIndex % 2 === 1
                ? "bg-muted/30"
                : ""
        }`}
      >
        {/* Name */}
        <td className="px-2 py-0 sm:py-1 align-middle font-medium text-foreground sticky left-0 z-10 bg-card border-r border-border/60 min-w-[180px] max-w-[220px] sm:min-w-[320px] sm:max-w-[420px]">
          <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-hidden">
            {!isSubproduct && hasChildren && (
              <button onClick={() => toggleExpand(p.id)} className="p-0.5 rounded hover:bg-muted shrink-0">
                {isExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                )}
              </button>
            )}
            {isSubproduct && <span className="ml-5 text-muted-foreground shrink-0">└</span>}
            {!isSubproduct && !hasChildren && <span className="w-5 shrink-0" />}
            <ProductThumb
              src={(p as any).image_url}
              alt={p.name}
              productId={p.id}
              className="h-7 w-9 sm:h-14 sm:w-20"
            />
            <span
              className={`truncate whitespace-nowrap sm:whitespace-normal sm:break-words leading-tight text-[11px] ${isSubproduct ? "text-muted-foreground" : ""}`}
              title={p.name}
            >
              {p.name}
            </span>
            {/* Detaljmärken tar för mycket höjd på mobil – visas i produktdialogen istället */}
            <span className="hidden sm:flex items-center gap-1.5 flex-wrap">
              {/* Arter med sorteringsregister köps bara in på storleksvariant. */}
              {(p as any).purchasable === false && (
                <Badge variant="outline" className="shrink-0 px-1 py-0 text-[9px] text-muted-foreground">
                  ej inköpsbar
                </Badge>
              )}
              {hasChildren && (
                <Badge variant="secondary" className="text-[9px] px-1 py-0 ml-1 rounded-none shrink-0">
                  {p.subproducts.length} del
                </Badge>
              )}
              {(p as any).family_id && (
                <Badge
                  variant="outline"
                  className="shrink-0 px-1 py-0 text-[9px] text-primary"
                  title="Del av produktfamilj — förpackningar summeras ihop i Lager"
                >
                  {productFamilies.find((f) => f.id === (p as any).family_id)?.name || "familj"}
                </Badge>
              )}
              <AllergenBadge product={p as any} />
            </span>

          </div>
        </td>
        <td className="px-2 py-0 align-middle font-mono text-muted-foreground text-[10px] whitespace-nowrap">{p.sku}</td>
        <td className="px-2 py-0 align-middle whitespace-nowrap"><CategoryBadge name={p.category} /></td>

        <td className="px-2 py-0 align-middle text-muted-foreground">{p.unit}</td>
        {showDetails && (
          <td className="px-2 py-0 align-middle font-mono text-muted-foreground">{(p as any).hs_code || "–"}</td>
        )}
        {showDetails && (
        <td className="px-2 py-0 align-middle">
          <Select
            value={(p as any).producer || "__none__"}
            onValueChange={async (val) => {
              const producer = val === "__none__" ? null : val;
              await supabase
                .from("products")
                .update({ producer } as any)
                .eq("id", p.id);
              qc.invalidateQueries({ queryKey: ["products"] });
            }}
          >
            <SelectTrigger className="h-7 w-28 text-[10px] border-transparent bg-transparent hover:border-input focus:border-input focus:bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__" className="text-[10px] text-muted-foreground">
                –
              </SelectItem>
              {PRODUCERS.map((pr) => (
                <SelectItem key={pr} value={pr} className="text-[10px]">
                  {pr}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </td>
        )}

        {/* ── Hållbarhet ── */}
        {showDetails && (
        <td className="px-2 py-0 align-middle">
          {isAggregatedParent ? (
            <span className="text-[11px] text-muted-foreground/40 font-mono tabular-nums">–</span>
          ) : (
            <div className="inline-flex items-center gap-1">
              <ShelfLifeBadge days={shelfLifeDays} openDays={shelfLifeOpenDays} />
              <span className="inline-flex items-center" title="Sluten förpackning (dagar)">
                <input
                  type="number"
                  inputMode="decimal"
                  min="1"
                  max="9999"
                  defaultValue={shelfLifeDays || ""}
                  placeholder="–"
                  className="w-9 h-6 !text-[11px] font-mono tabular-nums text-right rounded border border-transparent bg-transparent hover:border-input focus:border-input focus:bg-background focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  onBlur={async (e) => {
                    const val = e.target.value ? Number(e.target.value) : null;
                    if (val === shelfLifeDays) return;
                    await supabase
                      .from("products")
                      .update({ shelf_life_days: val } as any)
                      .eq("id", p.id);
                    qc.invalidateQueries({ queryKey: ["products"] });
                    toast({
                      title: "Hållbarhet sparad",
                      description: `${p.name}: ${val ? `${val} dagar sluten` : "borttagen"}`,
                    });
                  }}
                />
                <span className="text-[10px] text-muted-foreground/50 ml-0.5">d</span>
              </span>
              <span className="text-[10px] text-muted-foreground/40">/</span>
              <span className="inline-flex items-center" title="Efter öppnad förpackning (dagar)">
                <input
                  type="number"
                  inputMode="decimal"
                  min="1"
                  max="9999"
                  defaultValue={shelfLifeOpenDays || ""}
                  placeholder="–"
                  className="w-9 h-6 !text-[11px] font-mono tabular-nums text-right rounded border border-transparent bg-transparent hover:border-input focus:border-input focus:bg-background focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  onBlur={async (e) => {
                    const val = e.target.value ? Number(e.target.value) : null;
                    if (val === shelfLifeOpenDays) return;
                    await supabase
                      .from("products")
                      .update({ shelf_life_open_days: val } as any)
                      .eq("id", p.id);
                    qc.invalidateQueries({ queryKey: ["products"] });
                    toast({
                      title: "Hållbarhet öppnad sparad",
                      description: `${p.name}: ${val ? `${val} dagar öppnad` : "borttagen"}`,
                    });
                  }}
                />
                <span className="text-[10px] text-muted-foreground/50 ml-0.5">d</span>
              </span>
            </div>
          )}
        </td>
        )}

        {/* Prices */}
        {isWholesale && (
          <td className="px-2 py-0 align-middle text-right min-w-[92px]">
            {isAggregatedParent ? (
              <span className="!text-[11px] font-mono tabular-nums text-foreground">{fmtNum(agg!.cost_price)}</span>
            ) : (
              <NumCell
                value={costVal}
                muted={Number(p.cost_price) === 0}
                onFocusStart={() => {
                  if (!inlineEdits[p.id]) startInlineEdit(p);
                }}
                onChange={(n) => updateInlineCost(p.id, n)}
                onEnter={() => saveInlineEdit(p)}
              />
            )}
          </td>
        )}
        {isWholesale && showDetails && (
          <td className="px-2 py-0 align-middle text-right">
            {(() => {
              const last = latestPriceMap?.get(p.id);
              if (!last) return <span className="!text-[11px] font-mono tabular-nums text-muted-foreground/40">–</span>;
              return (
                <button
                  type="button"
                  onClick={() => setHistoryProduct(p.id)}
                  title={`${last.reason || "Prisändring"} · ${fmtNum(Number(last.cost_price))} kr`}
                  className="!text-[11px] font-mono tabular-nums text-muted-foreground hover:text-foreground hover:underline"
                >
                  {format(new Date(last.created_at), "yy-MM-dd")}
                </button>
              );
            })()}
          </td>
        )}
        {isWholesale && (
          <td className="px-2 py-0 align-middle text-right min-w-[96px]">
            {isAggregatedParent ? (
              <span className="!text-[11px] font-mono tabular-nums text-muted-foreground/40">–</span>
            ) : (
              <div
                className="leading-tight"
                title={
                  Number((p as any).day_price) > 0
                    ? `Viktat snitt av ${(p as any).day_price_lots || 0} aktiva parti(er). Senast omräknat ${
                        (p as any).day_price_updated_at
                          ? format(new Date((p as any).day_price_updated_at), "yy-MM-dd HH:mm")
                          : "–"
                      }. Används för prissättning och beställningar, aldrig lagervärdering.`
                    : "Inget aktivt partisaldo — dagspriset är nollat."
                }
              >
                <span
                  className={`!text-[11px] font-mono tabular-nums ${
                    Number((p as any).day_price) > 0 ? "text-primary" : "text-muted-foreground/40"
                  }`}
                >
                  {Number((p as any).day_price) > 0 ? fmtNum(Number((p as any).day_price)) : "–"}
                </span>
                <span className="block text-[9px] text-muted-foreground">
                  {Number((p as any).day_price) > 0
                    ? `${(p as any).day_price_lots || 0} parti${
                        (p as any).day_price_updated_at
                          ? " · " + format(new Date((p as any).day_price_updated_at), "HH:mm")
                          : ""
                      }`
                    : "0 parti"}
                </span>
              </div>
            )}
          </td>
        )}
        <td className="px-2 py-0 align-middle text-right min-w-[92px]">
          {isAggregatedParent ? (
            <span className="!text-[11px] font-mono tabular-nums text-foreground">
              {fmtNum(agg ? agg.wholesale_price : Number(p.wholesale_price))}
            </span>
          ) : isWholesale ? (
            <NumCell
              value={wholesaleVal}
              muted={Number(p.wholesale_price) === 0}
              onFocusStart={() => {
                if (!inlineEdits[p.id]) startInlineEdit(p);
              }}
              onChange={(n) => updateInlineWholesale(p.id, n)}
              onEnter={() => saveInlineEdit(p)}
            />
          ) : (
            <span className="!text-[11px] font-mono tabular-nums text-foreground">{fmtNum(Number(p.wholesale_price))}</span>
          )}
        </td>
        {isWholesale && showDetails && (
          <td className="px-2 py-0 align-middle text-right min-w-[64px]">
            {isAggregatedParent ? (
              <span className="!text-[11px] font-mono tabular-nums text-muted-foreground">
                {calcMargin(agg!.cost_price, agg!.wholesale_price)}%
              </span>
            ) : (
              <div className="leading-tight">
                <NumCell
                  value={marginVal}
                  decimals={0}
                  suffix="%"
                  widthClass="w-14"
                  muted={Number(marginVal) === 0}
                  onFocusStart={() => {
                    if (!inlineEdits[p.id]) startInlineEdit(p);
                  }}
                  onChange={(n) => updateInlineMargin(p.id, n)}
                  onEnter={() => saveInlineEdit(p)}
                />
                <span
                  className={`block text-[9px] ${eff.source === "day_price" ? "text-primary" : "text-muted-foreground"}`}
                  title={
                    eff.source === "day_price"
                      ? `Marginal och utpris räknas mot dagspriset ${fmtNum(eff.value)} kr (${eff.lots} aktiva parti(er)).`
                      : `Inget aktivt dagspris — marginal och utpris räknas mot reservpriset ${fmtNum(eff.value)} kr.`
                  }
                >
                  {COST_SOURCE_LABEL[eff.source]}
                </span>
              </div>
            )}
          </td>
        )}
        {isWholesale && showDetails && (
          <td className="px-2 py-0 align-middle text-right min-w-[92px] !text-[11px] font-mono tabular-nums text-muted-foreground">
            {(() => {
              const v = agg ? agg.retail_suggested : (p.retail_suggested ? Number(p.retail_suggested) : 0);
              if (!v) return <span className="text-muted-foreground/40">–</span>;
              return fmtNum(v);
            })()}
          </td>
        )}


        {/* Barcode */}
        {showDetails && (
        <td className="px-2 py-0 align-middle">
          {barcode ? (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setBarcodePreview(p)}
                className="font-mono text-[10px] text-primary hover:underline tabular-nums truncate max-w-[100px]"
                title={barcode}
              >
                {barcode}
              </button>
              <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0" onClick={() => printLabel(p)}>
                <Printer className="h-3 w-3" />
              </Button>
            </div>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              className="h-5 text-[10px] gap-1 text-muted-foreground"
              onClick={() => generateBarcodeForProduct(p.id)}
            >
              <Tag className="h-3 w-3" /> Generera
            </Button>
          )}
        </td>
        )}

        {/* Stock */}
        <td className="px-2 py-0 align-middle text-right !text-[11px] font-mono tabular-nums font-medium">
          {(() => {
            const stockVal = Number(agg ? agg.stock : p.stock);
            if (!stockVal) return <span className="text-muted-foreground/40">–</span>;
            return (
              <span className={stockVal < 0 ? "text-destructive" : "text-foreground"}>
                {stockVal.toLocaleString("sv-SE", { minimumFractionDigits: Number.isInteger(stockVal) ? 0 : 1, maximumFractionDigits: 1 })}
              </span>
            );
          })()}
        </td>

        {/* Actions */}
        <td className="px-2 py-0 align-middle text-center">
          <div className="flex items-center justify-center gap-1">
            {isWholesale && hasChanges && (
              <>
                <Button
                  variant="default"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => saveInlineEdit(p)}
                  disabled={updateProduct.isPending}
                >
                  <Check className="h-3.5 w-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => cancelInlineEdit(p.id)}>
                  <X className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
            {isWholesale && !isAggregatedParent && (
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={() => setHistoryProduct(p.id)}
                title="Prishistorik"
              >
                <History className="h-3.5 w-3.5" />
              </Button>
            )}
            {isWholesale && !isSubproduct && (
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={() => openAddSubproduct(p.id)}
                title="Lägg till delprodukt"
              >
                <Layers className="h-3.5 w-3.5" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              title="Så gör vi produkten — produktionsrecept"
              onClick={() => switchTab(`/produktion-recept?product=${p.id}`)}
            >
              <ChefHat className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => openEdit(p)}>
              <Edit className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-destructive hover:text-destructive"
              onClick={() => setDeleteTarget({ id: p.id, name: p.name })}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </td>
      </tr>
    );
  };

  if (completionView) return <ProductCompletion onBack={() => setCompletionView(false)} />;
  if (contentView) return <ContentDeclarations onBack={() => setContentView(false)} />;

  return (
    <div className="p-4 md:p-6 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div>
          <h1 className="text-xl font-heading font-bold text-foreground flex items-center gap-2">
            <Package className="h-5 w-5 text-primary" /> Produkter
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isWholesale
              ? "Central produktbank — produkter, priser, marginaler, hållbarhet och streckkoder."
              : "Central produktbank — alla produkter som används i beställningar, lager och fakturering."}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={() => setContentView(true)}>Innehållsdeklaration</Button>
          <Button variant="outline" size="sm" onClick={() => setCompletionView(true)}>Produktkomplettering</Button>
          {productsWithout > 0 && (
            <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={generateAllBarcodes}>
              <Tag className="h-3.5 w-3.5" /> Generera alla streckkoder ({productsWithout})
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 text-xs"
            onClick={() => setPriceListOpen(true)}
          >
            <FileDown className="h-3.5 w-3.5" /> Skapa prislista
          </Button>
          <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => setImportOpen(true)}>
            <Upload className="h-3.5 w-3.5" /> Import / Export
          </Button>
          <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => setImageUploadOpen(true)}>
            <ImageIcon className="h-3.5 w-3.5" /> Bilder (bulk)
          </Button>
          <Button size="sm" className="gap-1.5 text-xs" onClick={openAdd}>
            <Plus className="h-3.5 w-3.5" /> Lägg till produkt
          </Button>
        </div>
      </div>

      <PriceListDialog
        open={priceListOpen}
        onOpenChange={setPriceListOpen}
        products={products as any}
        allProducts={allProducts as any}
      />

      <ProductImportDialog open={importOpen} onOpenChange={setImportOpen} />
      <Dialog open={Boolean(declarationProduct)} onOpenChange={v => { if (!v) setDeclarationProduct(null); }}>
        <DialogContent className="max-h-[90vh] supports-[height:100dvh]:max-h-[90dvh] overflow-y-auto">
          <DialogHeader><DialogTitle>Innehållsdeklaration: {declarationProduct?.name}</DialogTitle></DialogHeader>
          {declarationProduct && <DeclarationEditor key={declarationProduct.id} product={declarationProduct} onSaved={() => { setDeclarationProduct(null); qc.invalidateQueries({ queryKey: ["product-declarations"] }); qc.invalidateQueries({ queryKey: ["products"] }); }} />}
        </DialogContent>
      </Dialog>

      <ProductImageBulkUpload open={imageUploadOpen} onOpenChange={setImageUploadOpen} />

      {isWholesale && <SavedPriceLists allStores />}

      {/* Warning: products missing shelf life */}
      {productsMissingShelfLife > 0 && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-md border border-amber-500/30 bg-amber-500/5 text-xs text-amber-700">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span>
            <span className="font-medium">{productsMissingShelfLife} produkter</span> saknar hållbarhet —
            ange antal dagar direkt i tabellen för att aktivera automatiskt utgångsdatum.

          </span>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Sök namn, SKU eller streckkod..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-8 text-xs"
          />
        </div>
        <Select
          value={filterCategory}
          onValueChange={(val) => {
            if (val === "__add_new__") {
              setAddCategoryOpen(true);
            } else {
              setFilterCategory(val);
            }
          }}
        >
          <SelectTrigger className="h-8 text-xs w-44">
            <SelectValue placeholder="Alla kategorier" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="text-xs">
              Alla kategorier
            </SelectItem>
            {FILTER_CATEGORIES.map((c) => (
              <SelectItem key={c} value={c} className="text-xs">
                {c}
              </SelectItem>
            ))}
            <SelectItem value="__add_new__" className="text-xs font-medium text-primary">
              + Lägg till kategori
            </SelectItem>
          </SelectContent>
        </Select>
        <Button
          variant={showDetails ? "secondary" : "outline"}
          size="sm"
          className="h-8 text-xs gap-1.5 sm:ml-auto"
          onClick={() => setShowDetails((v) => !v)}
          title="Visa eller göm HS-kod, producent, hållbarhet, EAN, marginal och rek. butikspris"
        >
          {showDetails ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          {showDetails ? "Göm detaljer" : "Visa detaljer"}
        </Button>
      </div>

      {/* Table */}
      <Card className="shadow-card">
        <CardContent className="p-0">
          <div className="overflow-auto max-h-[75vh]">
            <table className="w-full text-[10px]">
              <thead className="sticky top-0 z-30">
                <tr className="border-b border-border bg-muted h-6">
                  <th className="px-2 py-0 text-left font-medium text-muted-foreground text-[9px] uppercase tracking-wider sticky left-0 z-40 bg-muted border-r border-border/60">Produkt</th>

                  <th className="px-2 py-0 text-left font-medium text-muted-foreground text-[9px] uppercase tracking-wider">SKU</th>
                  <th className="px-2 py-0 text-left font-medium text-muted-foreground text-[9px] uppercase tracking-wider">Kat.</th>
                  <th className="px-2 py-0 text-left font-medium text-muted-foreground text-[9px] uppercase tracking-wider">Enh.</th>
                  {showDetails && <th className="px-2 py-0 text-left font-medium text-muted-foreground text-[9px] uppercase tracking-wider">HS</th>}
                  {showDetails && <th className="px-2 py-0 text-left font-medium text-muted-foreground text-[9px] uppercase tracking-wider">Prod.</th>}
                  {showDetails && <th className="px-2 py-0 text-left font-medium text-muted-foreground text-[9px] uppercase tracking-wider">Håll.</th>}
                  {isWholesale && (
                    <th
                      className="px-2 py-0 text-right font-medium text-muted-foreground text-[9px] uppercase tracking-wider"
                      title="Reservpris: manuellt inköpspris som bara används när produkten saknar aktivt dagspris."
                    >
                      Reservpris
                    </th>
                  )}
                  {isWholesale && showDetails && <th className="px-2 py-0 text-right font-medium text-muted-foreground text-[9px] uppercase tracking-wider" title="Senaste prisändring">Sen.ink.</th>}
                  {isWholesale && (
                    <th
                      className="px-2 py-0 text-right font-medium text-muted-foreground text-[9px] uppercase tracking-wider"
                      title="Dagspris: viktat snitt av aktiva partier. Används för prissättning och beställningar, aldrig för lagervärdering."
                    >
                      Dagspris
                    </th>
                  )}
                  <th className="px-2 py-0 text-right font-medium text-muted-foreground text-[9px] uppercase tracking-wider">
                    {isWholesale ? "Gr.pris" : "Pris"}
                  </th>
                  {isWholesale && showDetails && <th className="px-2 py-0 text-right font-medium text-muted-foreground text-[9px] uppercase tracking-wider">Marg.</th>}
                  {isWholesale && showDetails && <th className="px-2 py-0 text-right font-medium text-muted-foreground text-[9px] uppercase tracking-wider">Rek.but.</th>}
                  {showDetails && <th className="px-2 py-0 text-left font-medium text-muted-foreground text-[9px] uppercase tracking-wider">EAN</th>}
                  <th className="px-2 py-0 text-right font-medium text-muted-foreground text-[9px] uppercase tracking-wider">Lager</th>
                  <th className="px-2 py-0 text-center font-medium text-muted-foreground text-[9px] uppercase tracking-wider">Åtg.</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={20} className="p-8 text-center text-muted-foreground">
                      Inga produkter hittades.
                    </td>
                  </tr>
                )}
                {(() => {
                  let rowIdx = 0;
                  return filtered.map((p) => {
                    const isExpanded = expandedProducts.has(p.id);
                    const currentIdx = rowIdx++;
                    return (
                      <>{renderProductRow(p, false, currentIdx)}
                        {isExpanded && p.subproducts.map((sp) => renderProductRow(sp, true, rowIdx++))}
                      </>
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <p className="text-[10px] text-muted-foreground">
        Visar <span className="font-bold text-foreground">{filtered.length}</span> av {products.length} aktiva produkter
        {productsWithout > 0 && (
          <>
            {" "}
            · <span className="text-warning font-medium">{productsWithout} saknar streckkod</span>
          </>
        )}
        {productsMissingShelfLife > 0 && (
          <>
            {" "}
            · <span className="text-amber-600 font-medium">{productsMissingShelfLife} saknar hållbarhet</span>
          </>
        )}
      </p>

      {/* Barcode Preview */}
      <Dialog open={!!barcodePreview} onOpenChange={(open) => !open && setBarcodePreview(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-heading text-sm">{barcodePreview?.name}</DialogTitle>
            <DialogDescription className="text-xs">SKU: {barcodePreview?.sku}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-3 py-4">
            {barcodePreview && <BarcodeDisplay value={(barcodePreview as any).barcode} width={2} height={70} />}
            <p className="text-xs text-muted-foreground font-mono">{(barcodePreview as any)?.barcode}</p>
          </div>
          <DialogFooter>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => printLabel(barcodePreview)}>
              <Printer className="h-3.5 w-3.5" /> Skriv ut etikett
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-heading">{editId ? "Redigera produkt" : "Lägg till produkt"}</DialogTitle>
            <DialogDescription className="text-xs">Fyll i produktuppgifterna nedan.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {editId && (
              <ProductStockFlow productId={editId} productName={form.name} unit={form.unit} />
            )}
            <div className="space-y-1.5">
              <Label className="text-xs">Produktnamn *</Label>
              <Input value={form.name} onChange={(e) => setField("name", e.target.value)} className="h-8 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Produktbild</Label>
              <div className="flex items-center gap-2">
                <ProductThumb src={form.image_url} alt={form.name || "Produktbild"} static />
                <div className="flex-1 space-y-1.5">
                  <Input
                    value={form.image_url}
                    onChange={(e) => setField("image_url", e.target.value)}
                    placeholder="https://..."
                    className="h-8 text-xs"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      ref={imageFileRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) uploadProductImage(file);
                        e.target.value = "";
                      }}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-[11px]"
                      disabled={uploadingImage}
                      onClick={() => imageFileRef.current?.click()}
                    >
                      {uploadingImage ? "Laddar upp..." : "Ladda upp bild"}
                    </Button>
                    {form.image_url && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 text-[11px] text-muted-foreground"
                        onClick={() => setField("image_url", "")}
                      >
                        Ta bort
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>
            {editId && <ProductPhotosGallery productId={editId} productName={form.name} />}
            {editId && <SenastePrisandringar productId={editId} />}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Kategori *</Label>
                <Select value={form.category} onValueChange={(v) => setField("category", v)}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Välj" />
                  </SelectTrigger>
                  <SelectContent>
                    {selectableCategories(form.category, CATEGORIES).map((c) => (
                      <SelectItem key={c} value={c} className="text-xs">
                        {c}
                        {isDeprecatedCategory(c) ? " (utgången)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Enhet</Label>
                <Select value={form.unit} onValueChange={(v) => setField("unit", v)}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {UNITS.map((u) => (
                      <SelectItem key={u} value={u} className="text-xs">
                        {u}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* ── NEW: Shelf life field ── */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium flex items-center gap-1.5">
                <Clock className="h-3 w-3 text-primary" />
                Hållbarhet sluten förpackning (dagar) *
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  inputMode="decimal"
                  min="1"
                  max="9999"
                  value={form.shelf_life_days}
                  onChange={(e) => setField("shelf_life_days", e.target.value)}
                  placeholder="T.ex. 9"
                  className="h-8 text-xs w-28"
                />
                <span className="text-xs text-muted-foreground">
                  dagar från produktions- eller ankomstdatum, oöppnad/skyddande atmosfär
                </span>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Input
                  type="number"
                  inputMode="decimal"
                  min="1"
                  max="9999"
                  value={form.shelf_life_open_days}
                  onChange={(e) => setField("shelf_life_open_days", e.target.value)}
                  placeholder="T.ex. 3"
                  className="h-8 text-xs w-28"
                />
                <span className="text-xs text-muted-foreground">dagar efter öppnad förpackning</span>
              </div>
              {/* Quick presets */}
              <div className="flex flex-wrap gap-1 mt-1">
                {[
                  { label: "Färsk fisk (3d)", value: "3" },
                  { label: "Beredd (5d)", value: "5" },
                  { label: "Kokta skaldjur (9d)", value: "9" },
                  { label: "Rökt (14d)", value: "14" },
                  { label: "Fryst (365d)", value: "365" },
                ].map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    className={`text-[10px] px-2 py-0.5 rounded-full border transition-colors ${
                      form.shelf_life_days === preset.value
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
                    }`}
                    onClick={() => setField("shelf_life_days", preset.value)}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            {/* Allergener — används för varning vid kundbeställningar */}
            <div>
              {editId && /^(sillar|såser)/i.test(form.category || "") && declarations.data?.some(p => p.id === editId) && (
                <div className="mb-4 rounded-md border p-3">
                  <p className="mb-2 text-sm font-medium">Innehållsförteckning</p>
                  <DeclarationEditor key={`inline-${editId}`} product={declarations.data!.find(p => p.id === editId)!} onSaved={(al, ok) => { setField("allergens", al as any); if (ok) setField("allergens_checked" as any, true as any); toast({ title: "Innehållsförteckning sparad" }); qc.invalidateQueries({ queryKey: ["product-declarations"] }); qc.invalidateQueries({ queryKey: ["products"] }); }} />
                </div>
              )}
              {editId && !/^(sillar|såser)/i.test(form.category || "") && <Button variant="outline" className="mb-3" disabled={!declarations.data?.some(p => p.id === editId)} onClick={() => {
                const declaration = declarations.data?.find(p => p.id === editId);
                if (declaration) { setDialogOpen(false); setDeclarationProduct(declaration); }
              }}>Ingrediensförteckning och innehållsdeklaration</Button>}
              <Label className="text-xs">Allergener i varan</Label>
              <div className="mt-1 flex flex-wrap gap-1">
                {ALLERGENS.map((a) => {
                  const on = (form.allergens || []).includes(a.key);
                  return (
                    <button
                      key={a.key}
                      type="button"
                      onClick={() =>
                        setField(
                          "allergens" as any,
                          (on
                            ? (form.allergens || []).filter((x: string) => x !== a.key)
                            : [...(form.allergens || []), a.key]) as any,
                        )
                      }
                      className={`rounded-full border px-2 py-1 text-[11px] ${
                        on
                          ? "border-primary bg-primary/10 font-semibold text-primary"
                          : "border-border text-muted-foreground hover:border-primary/50"
                      }`}
                    >
                      {a.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-[10px] text-muted-foreground">
                Systemet varnar i kundbeställningar när kunden angett att något av dessa ska undvikas.
              </p>

              <Label className="mt-3 block text-xs">Kan innehålla spår av</Label>
              <div className="mt-1 flex flex-wrap gap-1">
                {ALLERGENS.map((a) => {
                  const on = (form.may_contain || []).includes(a.key);
                  return (
                    <button
                      key={a.key}
                      type="button"
                      onClick={() =>
                        setField(
                          "may_contain" as any,
                          (on
                            ? (form.may_contain || []).filter((x: string) => x !== a.key)
                            : [...(form.may_contain || []), a.key]) as any,
                        )
                      }
                      className={`rounded-full border px-2 py-1 text-[11px] ${
                        on
                          ? "border-amber-500 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                          : "border-border text-muted-foreground hover:border-amber-500/50"
                      }`}
                    >
                      {a.label}
                    </button>
                  );
                })}
              </div>
              <label className="mt-3 flex min-h-11 items-start gap-2 text-sm">
                <Checkbox checked={allergenConfirmation} onCheckedChange={v => setAllergenConfirmation(Boolean(v))} />
                Jag bekräftar allergener och spårmärkning mot ingredienserna eller leverantörsspecifikationen.
              </label>
            </div>


            {/* Kräver hantering — blockerar auto-godkännande av pris */}
            <label className="flex cursor-pointer items-start gap-2 rounded-md border p-2">
              <input
                type="checkbox"
                checked={form.requires_processing}
                onChange={(e) => setField("requires_processing", e.target.checked as any)}
                className="mt-0.5 h-4 w-4 accent-primary"
              />
              <span className="text-xs">
                Kräver hantering (styckning/beredning)
                <span className="block text-[10px] text-muted-foreground">
                  Blockerar auto-godkännande av pris — priset måste granskas manuellt.
                </span>
              </span>
            </label>

            {/* Inköpsdag: hela färdiga varor köps samma dag, kokas/filéas den köps dagen innan */}
            <div className="space-y-1.5 rounded-md border p-2">
              <Label className="text-xs text-muted-foreground">Köps in innan leveransdagen</Label>
              <Select
                value={String(Number(form.purchase_lead_days) || 0)}
                onValueChange={(v) => setField("purchase_lead_days", v)}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Samma dag – hel vara, klar för försäljning</SelectItem>
                  <SelectItem value="1">Dagen innan – kokas eller filéas</SelectItem>
                  <SelectItem value="2">Två dagar innan</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-[10px] text-muted-foreground">
                Styr vilken dag butikens beställning hamnar på i inköpsschemat. Havskräftor till onsdag köps då på tisdag.
              </p>
            </div>

            {editId ? (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Reservpris (SEK)</Label>
                    <Input
                      value={form.cost_price}
                      readOnly
                      disabled
                      type="number"
                      inputMode="decimal"
                      className="h-8 text-xs bg-muted/50 cursor-not-allowed"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Grossistpris (SEK)</Label>
                    <Input
                      value={form.wholesale_price}
                      readOnly
                      disabled
                      type="number"
                      inputMode="decimal"
                      className="h-8 text-xs bg-muted/50 cursor-not-allowed"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Rek. butikspris</Label>
                    <Input
                      value={form.retail_suggested}
                      readOnly
                      disabled
                      type="number"
                      inputMode="decimal"
                      className="h-8 text-xs bg-muted/50 cursor-not-allowed"
                    />
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground">🔒 Priser ändras direkt i produktlistan</p>
              </>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Reservpris (SEK)</Label>
                    <NumberField
                      value={form.cost_price}
                      onValueChange={(raw) => setField("cost_price", raw.replace(",", "."))}
                      className="h-8 sm:h-8 text-left text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">
                      Grossistpris <span className="text-muted-foreground">+35%</span>
                    </Label>
                    <NumberField
                      value={form.wholesale_price}
                      onValueChange={(raw) => setField("wholesale_price", raw.replace(",", "."))}
                      className="h-8 sm:h-8 text-left text-xs bg-muted/50"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Rek. butikspris</Label>
                    <NumberField
                      value={form.retail_suggested}
                      onValueChange={(raw) => setField("retail_suggested", raw.replace(",", "."))}
                      className="h-8 sm:h-8 text-left text-xs"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">HS-kod</Label>
                <Input
                  value={form.hs_code}
                  onChange={(e) => setField("hs_code", e.target.value)}
                  placeholder="T.ex. 160420"
                  className="h-8 text-xs"
                />
                <p className="text-[10px] text-muted-foreground">
                  6-siffrigt internationellt HS-nummer. Schweiziska 8-siffriga tulltaxenummer för export ska
                  verifieras mot tares.ch.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Nettovikt per styck (KG)</Label>
                <NumberField
                  value={form.weight_per_piece}
                  onValueChange={(raw) => setField("weight_per_piece", raw.replace(",", "."))}
                  className="h-8 sm:h-8 text-left text-xs"
                />
                <p className="text-[10px] text-muted-foreground">
                  Fylls i på allt som räknas i styck (burk, påse, hink, hel fisk). Utan den kan lagret inte
                  summeras i kilo eller jämföras mellan förpackningar. Ex. 4 kg hink = 4, 200 g burk = 0,2.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Del av produktfamilj</Label>
                <Select
                  value={form.family_id || "__none__"}
                  onValueChange={(v) => setField("family_id", v === "__none__" ? "" : v)}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Ingen" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__" className="text-xs">
                      Ingen
                    </SelectItem>
                    {productFamilies.map((f) => (
                      <SelectItem key={f.id} value={f.id} className="text-xs">
                        {f.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-muted-foreground">
                  Samma vara i olika förpackningar, t.ex. Aioli löpvikt, 4 kg hink och 200 g burk.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Ny familj</Label>
                <div className="flex gap-1.5">
                  <Input
                    value={newFamilyName}
                    onChange={(e) => setNewFamilyName(e.target.value)}
                    placeholder="T.ex. Aioli"
                    className="h-8 text-xs"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    disabled={!newFamilyName.trim() || createFamily.isPending}
                    onClick={() =>
                      createFamily.mutate(newFamilyName, {
                        onSuccess: (fam) => {
                          setField("family_id", fam.id);
                          setNewFamilyName("");
                          toast({ title: "Familj skapad", description: fam.name });
                        },
                        onError: (err: any) =>
                          toast({ title: "Fel", description: err.message, variant: "destructive" }),
                      })
                    }
                  >
                    Skapa
                  </Button>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Producent</Label>
                <Select value={form.producer} onValueChange={(v) => setField("producer", v)}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Välj" />
                  </SelectTrigger>
                  <SelectContent>
                    {PRODUCERS.map((p) => (
                      <SelectItem key={p} value={p} className="text-xs">
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <label className="flex items-center gap-2 pt-1 text-xs">
                  <Checkbox checked={!!form.is_production_item} onCheckedChange={(v) => setField("is_production_item" as any, !!v as any)} />
                  Produktionens vara
                </label>
                <label className="flex items-center gap-2 pt-1 text-xs">
                  <Checkbox checked={!!(form as any).dold_i_partnerfeed} onCheckedChange={(v) => setField("dold_i_partnerfeed" as any, !!v as any)} />
                  Dölj i partnerfeed
                </label>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Ursprung</Label>
                <Input
                  value={form.origin}
                  onChange={(e) => setField("origin", e.target.value)}
                  placeholder="T.ex. Norge"
                  className="h-8 text-xs"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Vetenskapligt namn</Label>
              <Input
                value={form.latin_name}
                onChange={(e) => setField("latin_name", e.target.value)}
                placeholder="T.ex. Gadus morhua"
                className="h-8 text-xs italic"
              />
              <p className="text-[10px] text-muted-foreground">
                Krävs för fiskeri- och vattenbruksprodukter enligt EU 1379/2013, t.ex. Gadus morhua
              </p>
            </div>
            {!editId && (
              <div className="space-y-1.5">
                <Label className="text-xs">SKU (auto om tomt)</Label>
                <Input
                  value={form.sku}
                  onChange={(e) => setField("sku", e.target.value)}
                  placeholder="T.ex. VK-013"
                  className="h-8 text-xs"
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setDialogOpen(false)}>
              Avbryt
            </Button>
            <Button size="sm" onClick={handleSave} disabled={!form.name || !form.category}>
              {editId ? "Spara ändringar" : "Lägg till"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Subproduct Dialog */}
      <Dialog open={subproductDialogOpen} onOpenChange={setSubproductDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-sm flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" /> Lägg till delprodukt
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Namn *</Label>
              <Input
                value={subForm.name}
                onChange={(e) => setSubForm((f) => ({ ...f, name: e.target.value }))}
                className="h-8 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Reservpris</Label>
                <NumberField
                  value={subForm.cost_price}
                  onValueChange={(raw) => setSubForm((f) => ({ ...f, cost_price: raw.replace(",", ".") }))}
                  className="h-8 sm:h-8 text-left text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Grossistpris</Label>
                <NumberField
                  value={subForm.wholesale_price}
                  onValueChange={(raw) => setSubForm((f) => ({ ...f, wholesale_price: raw.replace(",", ".") }))}
                  className="h-8 sm:h-8 text-left text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Rek. butik</Label>
                <NumberField
                  value={subForm.retail_suggested}
                  onValueChange={(raw) => setSubForm((f) => ({ ...f, retail_suggested: raw.replace(",", ".") }))}
                  className="h-8 sm:h-8 text-left text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Vikt/st (kg)</Label>
                <NumberField
                  value={subForm.weight_per_piece}
                  onValueChange={(raw) => setSubForm((f) => ({ ...f, weight_per_piece: raw.replace(",", ".") }))}
                  className="h-8 sm:h-8 text-left text-xs"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setSubproductDialogOpen(false)}>
              Avbryt
            </Button>
            <Button size="sm" onClick={handleSaveSubproduct} disabled={!subForm.name || addSubproduct.isPending}>
              {addSubproduct.isPending ? "Sparar..." : "Lägg till"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ta bort produkt?</AlertDialogTitle>
            <AlertDialogDescription className="text-xs">
              "{deleteTarget?.name}" markeras som inaktiv. Historik bevaras.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Avbryt</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Ta bort
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Add Category */}
      <Dialog open={addCategoryOpen} onOpenChange={setAddCategoryOpen}>
        <DialogContent className="max-w-xs">
          <DialogHeader>
            <DialogTitle className="font-heading text-sm">Lägg till kategori</DialogTitle>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label className="text-xs">Kategorinamn</Label>
            <Input
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              className="h-8 text-xs"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter" && newCategoryName.trim()) handleAddCategory();
              }}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setAddCategoryOpen(false);
                setNewCategoryName("");
              }}
            >
              Avbryt
            </Button>
            <Button size="sm" disabled={!newCategoryName.trim() || addCategory.isPending} onClick={handleAddCategory}>
              {addCategory.isPending ? "Sparar..." : "Lägg till"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Price History */}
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
        <DialogHeader>
          <DialogTitle>Prishistorik</DialogTitle>
        </DialogHeader>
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
                    <TableCell className="text-sm">
                      {h.created_at ? format(new Date(h.created_at), "yyyy-MM-dd") : "–"}
                    </TableCell>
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
