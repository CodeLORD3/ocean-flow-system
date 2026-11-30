import { svenskDatum } from "@/lib/swedishTime";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Plus,
  Search,
  Trash2,
  User,
  Fish,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ProductThumb } from "@/components/products/ProductThumb";
import { useCategoryVisibility } from "@/hooks/useCategoryVisibility";
import { RetailCustomerDialog } from "@/components/orders/RetailCustomerDialog";
import { useProducts } from "@/hooks/useProducts";
import { useStores } from "@/hooks/useStores";
import { useStaffAuth } from "@/contexts/StaffAuthContext";
import { useActiveUser } from "@/contexts/ActiveUserContext";
import { StaffPicker } from "@/components/orders/StaffPicker";
import {
  useCreateCustomerOrder,
  useRetailCustomers,
  fetchTodaysPrice,
  NewOrderLineInput,
} from "@/hooks/useCustomerOrders";
import {
  RetailCustomer,
  shelfLifeWarning,
  needsDeliveryAddress,
  OrderType,
} from "@/lib/customerOrders";
import { OrderTypeIcon } from "@/components/orders/OrderTypeIcon";
import { qtyText } from "@/lib/retailCustomerStats";
import { getStoreCurrency } from "@/lib/currency";
import {
  useMajorHolidays,
  useSameDayOrders,
  useSpecialDays,
  useStoreOrderSettings,
} from "@/hooks/useStoreOrderSettings";
import {
  ALLERGENS,
  checkAllergens,
  checkCapacity,
  dayWindow,
  scaleQuantity,
  weekdayName,
} from "@/lib/catering";

const nf = (v: number, d = 2) =>
  Number(v || 0).toLocaleString("sv-SE", { minimumFractionDigits: d, maximumFractionDigits: d });

interface DraftLine extends NewOrderLineInput {
  key: string;
  productName: string;
  imageUrl?: string | null;
  allergens?: string[] | null;
  warning?: string | null;
  locked_from_scaling?: boolean;
}

const STEP_TITLES = ["Lägg till produkter", "Välj kund", "Leveranssätt", "Bekräfta"];

/**
 * Guidat flöde i fyra steg: produkter, kund, hämtning, bekräfta.
 * Produkterna först — personalen börjar oftast med vad kunden vill ha.
 */
export function CustomerOrderWizard({
  open,
  onOpenChange,
  storeId,
  storeName,
  currency: currencyProp,
  initialCustomer,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  storeId: string;
  storeName?: string | null;
  currency?: string;
  /** Förvald kund, används av genvägen "Ny order" på kundkortet. */
  initialCustomer?: RetailCustomer | null;
}) {
  const [step, setStep] = useState(1);
  const { activeUser } = useActiveUser();
  const { staff } = useStaffAuth();
  const { data: products = [] } = useProducts();
  const { isCategoryVisible } = useCategoryVisibility(storeId);
  const { data: stores = [] } = useStores();
  const createOrder = useCreateCustomerOrder();

  /** Hämtningsbutik. Byte flyttar hela ordern (priser, kundsök, sparning). */
  const [pickupStoreId, setPickupStoreId] = useState(storeId);
  const pickupStore = stores.find((store) => store.id === pickupStoreId);
  const currency = pickupStore ? getStoreCurrency(pickupStore) : currencyProp ?? "SEK";

  const [customerSearch, setCustomerSearch] = useState("");
  const { data: customers = [] } = useRetailCustomers(pickupStoreId, customerSearch);
  const [customer, setCustomer] = useState<RetailCustomer | null>(initialCustomer ?? null);
  const [customerDialog, setCustomerDialog] = useState(false);

  const [category, setCategory] = useState("vanlig");
  const [status, setStatus] = useState("ny");
  const [orderType, setOrderType] = useState<OrderType>("upphamtning");
  const [address, setAddress] = useState({ street: "", postal_code: "", city: "" });
  const [wantedDate, setWantedDate] = useState(() => svenskDatum());
  const [wantedTime, setWantedTime] = useState("");
  const [source, setSource] = useState("telefon");
  const [guestCount, setGuestCount] = useState("");
  const [allergyNote, setAllergyNote] = useState("");
  const [excludedAllergens, setExcludedAllergens] = useState<string[]>([]);
  const [note, setNote] = useState("");
  /** Obligatoriskt: den som lägger in beställningen i systemet. */
  const [receivedBy, setReceivedBy] = useState<{ staffId: string; name: string } | null>(null);
  const [showMore, setShowMore] = useState(false);

  const [lines, setLines] = useState<DraftLine[]>([]);
  const [productSearch, setProductSearch] = useState("");
  const [pending, setPending] = useState<{ product: any; qty: string; portion: string } | null>(null);
  const [freeText, setFreeText] = useState({ name: "", qty: "", price: "" });
  const productInput = useRef<HTMLInputElement>(null);
  const qtyInput = useRef<HTMLInputElement>(null);

  /* Butiker användaren får hämta i. Tom behörighetslista = alla butiker. */
  const allowedStores = useMemo(() => {
    const shops = stores.filter((s) => !s.is_wholesale);
    const ids = new Set([
      ...(staff?.allowed_store_ids ?? []),
      ...(staff?.allowed_store_id ? [staff.allowed_store_id] : []),
    ]);
    const list = ids.size === 0 || staff?.is_platform_admin ? shops : shops.filter((s) => ids.has(s.id));
    // Den butik flödet startade i ska alltid gå att välja
    return list.some((s) => s.id === storeId)
      ? list
      : [...shops.filter((s) => s.id === storeId), ...list];
  }, [stores, staff?.allowed_store_ids, staff?.allowed_store_id, storeId]);

  const pickupStoreName =
    allowedStores.find((s) => s.id === pickupStoreId)?.name ?? storeName ?? "";

  /* Förifyll med den som är inloggad, men kravet står kvar. */
  useEffect(() => {
    if (!receivedBy && activeUser)
      setReceivedBy({
        staffId: activeUser.id,
        name: `${activeUser.first_name} ${activeUser.last_name}`.trim(),
      });
  }, [activeUser, receivedBy]);

  /* Öppettider, kapacitetstak och storhelger för hämtningsbutiken */
  const { data: settings } = useStoreOrderSettings(pickupStoreId);
  const { data: specialDays = [] } = useSpecialDays(pickupStoreId);
  const { data: holidays = [] } = useMajorHolidays(pickupStoreId);
  const { data: sameDayOrders = [] } = useSameDayOrders(pickupStoreId, wantedDate);

  const capacity = useMemo(
    () =>
      checkCapacity({
        date: wantedDate,
        time: wantedTime || null,
        // Postas följer leveransreglerna eftersom varan lämnar butiken.
        orderType: orderType === "upphamtning" ? "upphamtning" : "leverans",
        category,
        settings,
        specialDays,
        holidays,
        sameDayOrders,
      }),
    [wantedDate, wantedTime, orderType, category, settings, specialDays, holidays, sameDayOrders],
  );

  const window_ = useMemo(
    () => dayWindow({ date: wantedDate, settings, specialDays, holidays }),
    [wantedDate, settings, specialDays, holidays],
  );

  useEffect(() => {
    if (!open) {
      setStep(1);
      setCustomer(initialCustomer ?? null);
      setCustomerSearch("");
      setLines([]);
      setPending(null);
      setProductSearch("");
      setWantedTime("");
      setGuestCount("");
      setAllergyNote("");
      setExcludedAllergens([]);
      setNote("");
      setStatus("ny");
      setCategory("vanlig");
      setOrderType("upphamtning");
      setAddress({ street: "", postal_code: "", city: "" });
      setShowMore(false);
      setPickupStoreId(storeId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, storeId]);

  useEffect(() => {
    if (customer) setExcludedAllergens(customer.excluded_allergens || []);
  }, [customer]);

  /* Adressen fylls från kundkortet när ordern ska levereras eller postas. */
  useEffect(() => {
    if (!customer || !needsDeliveryAddress(orderType)) return;
    setAddress((prev) =>
      prev.street || prev.postal_code || prev.city
        ? prev
        : {
            street: customer.street ?? "",
            postal_code: customer.postal_code ?? "",
            city: customer.city ?? "",
          },
    );
  }, [customer, orderType]);

  /* Cateringrader räknas om när gästantalet ändras. Låsta rader står kvar. */
  useEffect(() => {
    const guests = Number(guestCount || 0);
    if (category !== "catering" || !guests) return;
    setLines((prev) =>
      prev.map((l) =>
        l.portion_per_guest && !l.locked_from_scaling
          ? {
              ...l,
              quantity_ordered: scaleQuantity({
                portionPerGuest: l.portion_per_guest,
                guestCount: guests,
                currentQuantity: l.quantity_ordered,
              }),
            }
          : l,
      ),
    );
  }, [guestCount, category]);

  useEffect(() => {
    if (open && step === 1) setTimeout(() => productInput.current?.focus(), 50);
  }, [open, step]);

  useEffect(() => {
    if (pending) setTimeout(() => qtyInput.current?.focus(), 50);
  }, [pending]);

  const matches = useMemo(() => {
    const s = productSearch.trim().toLowerCase();
    if (!s) return [];
    return (products as any[])
      .filter((p) => isCategoryVisible(p.category))
      .filter((p) => p.name?.toLowerCase().includes(s) || p.sku?.toLowerCase().includes(s))
      .slice(0, 8);
  }, [products, productSearch, isCategoryVisible]);

  const estimatedTotal = lines.reduce(
    (sum, l) => sum + Number(l.quantity_ordered || 0) * Number(l.estimated_price_per_unit || 0),
    0,
  );

  /** Allergivarningar räknas om löpande, allergenvalen görs i steg 3. */
  const allergenConflicts = useMemo(
    () =>
      lines
        .map((l) => ({
          key: l.key,
          name: l.productName,
          message: checkAllergens({
            productName: l.productName,
            productAllergens: l.allergens,
            excluded: excludedAllergens,
          }).message,
        }))
        .filter((c) => !!c.message),
    [lines, excludedAllergens],
  );

  const addProduct = async (product: any, quantity: number, portionPerGuest?: number | null) => {
    const price = await fetchTodaysPrice(product.id, pickupStoreId);
    const warning = shelfLifeWarning({
      productName: product.name,
      shelfLifeDays: product.shelf_life_days,
      wantedDate,
    });
    setLines((prev) => [
      ...prev,
      {
        key: crypto.randomUUID(),
        product_id: product.id,
        productName: product.name,
        imageUrl: product.image_url,
        allergens: product.allergens ?? null,
        quantity_ordered: quantity,
        unit: product.unit || "kg",
        estimated_price_per_unit: price,
        portion_per_guest: portionPerGuest ?? null,
        warning,
      },
    ]);
    if (warning) toast.info(warning);
    setPending(null);
    setProductSearch("");
    setTimeout(() => productInput.current?.focus(), 50);
  };

  const setQty = (key: string, raw: string) =>
    setLines((prev) =>
      prev.map((l) =>
        l.key === key
          ? {
              ...l,
              quantity_ordered: Number(String(raw).replace(",", ".")) || 0,
              locked_from_scaling: true,
            }
          : l,
      ),
    );

  const submit = async () => {
    if (lines.length === 0) return toast.error("Ordern behöver minst en rad.");
    if (!customer) return toast.error("Välj kund först.");
    if (capacity.blocking) return toast.error(capacity.blocking);
    if (!receivedBy) return toast.error("Välj vem som lägger in beställningen.");

    try {
      await createOrder.mutateAsync({
        store_id: pickupStoreId,
        customer_id: customer.id,
        customer_name_snapshot: customer.name,
        customer_phone_snapshot: customer.phone,
        order_type: orderType,
        category,
        status,
        wanted_date: wantedDate,
        wanted_time: wantedTime || null,
        delivery_street: needsDeliveryAddress(orderType) ? address.street || null : null,
        delivery_postal_code: needsDeliveryAddress(orderType) ? address.postal_code || null : null,
        delivery_city: needsDeliveryAddress(orderType) ? address.city || null : null,
        guest_count: category === "catering" && guestCount ? Number(guestCount) : null,
        allergy_note: allergyNote || null,
        excluded_allergens: excludedAllergens,
        source,
        received_by_name: receivedBy.name,
        received_by_staff_id: receivedBy.staffId,
        note: note || null,
        lines: lines.map(({ key, productName, imageUrl, warning, allergens, ...l }) => l),
      });
      toast.success("Ordern är sparad.");
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message || "Ordern kunde inte sparas.");
    }
  };

  const goNext = () => {
    if (step === 1 && lines.length === 0) return toast.error("Lägg till minst en produkt.");
    if (step === 2 && !customer) return toast.error("Välj eller skapa kund.");
    if (step === 3 && capacity.blocking) return toast.error(capacity.blocking);
    if (step === 3 && !receivedBy) return toast.error("Välj vem som lägger in beställningen.");
    setStep(step + 1);
  };

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>

      <DialogContent className="flex h-[100vh] supports-[height:100dvh]:h-[100dvh] max-h-[100vh] supports-[height:100dvh]:max-h-[100dvh] w-full max-w-none flex-col gap-0 overflow-hidden rounded-none p-0 sm:h-auto sm:max-h-[92vh] sm:max-w-3xl sm:rounded-lg">
        <DialogHeader className="shrink-0 space-y-1.5 border-b border-border px-4 py-3 sm:px-6">
          <DialogTitle>Ny kundbeställning{storeName ? ` — ${storeName}` : ""}</DialogTitle>
          <DialogDescription>
            Steg {step} av 4: {STEP_TITLES[step - 1]}
          </DialogDescription>
        </DialogHeader>

        {/* Skrollbart innehåll, fast fot — samma mönster som kunddialogen. */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
        {/* Stegindikator: alla fyra steg synliga, kommande steg dämpade */}
        <div className="flex gap-2">

          {STEP_TITLES.map((t, i) => (
            <div key={t} className="flex-1 space-y-1">
              <div
                className={`h-1.5 rounded-full ${i + 1 <= step ? "bg-primary" : "bg-muted"}`}
              />
              <div
                className={`truncate text-[11px] ${
                  i + 1 === step
                    ? "font-semibold text-foreground"
                    : i + 1 < step
                      ? "text-muted-foreground"
                      : "text-muted-foreground/50"
                }`}
              >
                {i + 1}. {t}
              </div>
            </div>
          ))}
        </div>

        {/* ------------------------------------------ steg 1: produkter */}
        {step === 1 && (
          <div className="space-y-4">
            {!pending ? (
              <>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    ref={productInput}
                    className="h-12 pl-9"
                    aria-label="Sök efter en produkt"
                    placeholder="Sök efter en produkt"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && matches[0]) {
                        e.preventDefault();
                        setPending({ product: matches[0], qty: "", portion: "" });
                      }
                    }}
                  />
                </div>
                {matches.length > 0 && (
                  <div className="space-y-2 rounded-md border border-border p-2">
                    {matches.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => setPending({ product: p, qty: "", portion: "" })}
                        className="flex w-full items-center gap-3 rounded-md border border-border p-2 text-left hover:bg-accent"
                      >
                        <ProductThumb src={p.image_url} alt={p.name} static />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium">{p.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {p.category} · {p.unit}
                            {p.retail_suggested
                              ? ` · ${nf(Number(p.retail_suggested))} ${currency}/${p.unit}`
                              : ""}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <Card>
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-center gap-3">
                    <ProductThumb src={pending.product.image_url} alt={pending.product.name} static />
                    <div>
                      <div className="font-semibold">{pending.product.name}</div>
                      <div className="text-xs text-muted-foreground">
                        Uppskattat pris, dagens pris gäller vid hämtning
                      </div>
                    </div>
                  </div>
                  {category === "catering" && Number(guestCount || 0) > 0 && (
                    <div>
                      <Label htmlFor="wiz-portion">
                        Portion per gäst ({pending.product.unit || "kg"}) — {guestCount} gäster
                      </Label>
                      <Input
                        id="wiz-portion"
                        inputMode="decimal"
                        className="h-12"
                        value={pending.portion}
                        onChange={(e) => {
                          const portion = e.target.value;
                          const p = Number(String(portion).replace(",", "."));
                          setPending({
                            ...pending,
                            portion,
                            qty: p
                              ? String(Math.round(p * Number(guestCount) * 1000) / 1000)
                              : pending.qty,
                          });
                        }}
                      />
                    </div>
                  )}
                  <div>
                    <Label htmlFor="wiz-qty">
                      Antal / mängd ({pending.product.unit || "kg"})
                    </Label>
                    <Input
                      id="wiz-qty"
                      ref={qtyInput}
                      inputMode="decimal"
                      className="h-14 text-lg"
                      value={pending.qty}
                      onChange={(e) => setPending({ ...pending, qty: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          const q = Number(String(pending.qty).replace(",", "."));
                          if (!q) return toast.error("Ange en mängd.");
                          addProduct(
                            pending.product,
                            q,
                            Number(String(pending.portion).replace(",", ".")) || null,
                          );
                        }
                      }}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      className="h-12 flex-1"
                      onClick={() => {
                        const q = Number(String(pending.qty).replace(",", "."));
                        if (!q) return toast.error("Ange en mängd.");
                        addProduct(
                          pending.product,
                          q,
                          Number(String(pending.portion).replace(",", ".")) || null,
                        );
                      }}
                    >
                      Lägg till
                    </Button>
                    <Button variant="outline" className="h-12" onClick={() => setPending(null)}>
                      Avbryt
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="text-xs font-semibold text-muted-foreground">
              Du har lagt till {lines.length} {lines.length === 1 ? "produkt" : "produkter"}
            </div>

            {lines.length > 0 && (
              <div className="space-y-1.5">
                {lines.map((l) => (
                  <div
                    key={l.key}
                    className="flex items-center gap-2 rounded-md border border-border p-2 text-xs"
                  >
                    {l.is_free_text ? (
                      <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-md border border-dashed border-border">
                        <Fish className="h-4 w-4 text-muted-foreground" />
                      </div>
                    ) : (
                      <ProductThumb src={l.imageUrl} alt={l.productName} static />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">
                        {l.productName}
                        {l.is_free_text && (
                          <Badge variant="outline" className="ml-2 text-[10px]">
                            Fritext
                          </Badge>
                        )}
                      </div>
                      <div className="font-mono tabular-nums text-muted-foreground">
                        {l.estimated_price_per_unit != null
                          ? `${nf(Number(l.estimated_price_per_unit))} ${currency}/${l.unit}`
                          : "pris saknas"}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Input
                        inputMode="decimal"
                        aria-label={`Antal ${l.productName}`}
                        className="h-9 w-20 text-right font-mono tabular-nums"
                        value={qtyText(l.quantity_ordered, l.unit)}
                        onChange={(e) => setQty(l.key, e.target.value)}
                      />
                      <span className="w-6 text-muted-foreground">{l.unit}</span>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-9 text-muted-foreground"
                      onClick={() => setLines((prev) => prev.filter((x) => x.key !== l.key))}
                    >
                      <Trash2 className="mr-1 h-3.5 w-3.5" /> Ta bort
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <Card>
              <CardContent className="grid gap-2 p-3 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <Label className="text-xs">Fritextrad (t.ex. upplägg)</Label>
                  <Input
                    className="h-11"
                    value={freeText.name}
                    onChange={(e) => setFreeText({ ...freeText, name: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-xs">Antal</Label>
                  <Input
                    inputMode="decimal"
                    className="h-11"
                    value={freeText.qty}
                    onChange={(e) => setFreeText({ ...freeText, qty: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-xs">Pris</Label>
                  <Input
                    inputMode="decimal"
                    className="h-11"
                    value={freeText.price}
                    onChange={(e) => setFreeText({ ...freeText, price: e.target.value })}
                  />
                </div>
                <Button
                  variant="outline"
                  className="h-11 sm:col-span-4"
                  onClick={() => {
                    const q = Number(String(freeText.qty).replace(",", "."));
                    if (!freeText.name.trim() || !q)
                      return toast.error("Fritextraden behöver namn och antal.");
                    setLines((prev) => [
                      ...prev,
                      {
                        key: crypto.randomUUID(),
                        is_free_text: true,
                        free_text_name: freeText.name.trim(),
                        productName: freeText.name.trim(),
                        quantity_ordered: q,
                        unit: "st",
                        estimated_price_per_unit:
                          Number(String(freeText.price).replace(",", ".")) || null,
                      },
                    ]);
                    setFreeText({ name: "", qty: "", price: "" });
                  }}
                >
                  <Plus className="mr-2 h-4 w-4" /> Lägg till fritextrad
                </Button>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ------------------------------------------ steg 2: kund */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                autoFocus
                className="h-12 pl-9"
                aria-label="Sök namn eller telefon"
                placeholder="Sök namn eller telefon"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
              />
            </div>
            <div className="max-h-64 space-y-2 overflow-y-auto">
              {customers.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCustomer(c)}
                  className={`w-full rounded-md border p-3 text-left hover:bg-accent ${
                    customer?.id === c.id ? "border-primary bg-accent" : "border-border"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <div className="flex items-center gap-2 font-medium">
                        <span>{c.name}</span>
                        {c.is_company && (
                          <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
                            Företag
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {[c.is_company ? c.company_name : null, c.phone, c.city]
                          .filter(Boolean)
                          .join(" · ") || "Inga kontaktuppgifter"}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
              {customers.length === 0 && (
                <div className="space-y-2 py-4 text-center">
                  <p className="text-sm text-muted-foreground">Ingen kund matchar sökningen.</p>
                  <Button variant="outline" className="h-11" onClick={() => setCustomerDialog(true)}>
                    <Plus className="mr-2 h-4 w-4" /> Lägg till som ny kund
                  </Button>
                </div>
              )}
            </div>

            <Card>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <div className="text-sm font-semibold">Är kunden ny?</div>
                  <p className="text-xs text-muted-foreground">
                    Lägg upp kunden direkt här — samma formulär som i kundregistret.
                  </p>
                </div>
                <Button variant="outline" className="h-11" onClick={() => setCustomerDialog(true)}>
                  <Plus className="mr-2 h-4 w-4" /> lägg till ny kund
                </Button>
              </CardContent>
            </Card>

            {customer && (
              <div className="rounded-md bg-muted p-3 text-sm">
                Vald kund: <span className="font-semibold">{customer.name}</span>
                {customer.phone ? ` · ${customer.phone}` : ""}
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------ steg 3: hämtning */}
        {step === 3 && (
          <Card>
            <CardContent className="grid gap-3 p-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label>Leveranssätt</Label>
                <div className="mt-1 grid grid-cols-3 gap-2">
                  {(
                    [
                      { value: "upphamtning", label: "Upphämtning" },
                      { value: "leverans", label: "Leverans" },
                      { value: "postas", label: "Postas" },
                    ] as const
                  ).map((opt) => (
                    <Button
                      key={opt.value}
                      type="button"
                      variant={orderType === opt.value ? "default" : "outline"}
                      className="h-12 justify-center gap-1.5 text-xs sm:text-sm"
                      onClick={() => setOrderType(opt.value)}
                    >
                      <OrderTypeIcon orderType={opt.value} className="h-4 w-4" />
                      {opt.label}
                    </Button>
                  ))}
                </div>
                {orderType === "postas" && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Postas skickas med extern transportör, till exempel Posten eller annan
                    leveranstjänst.
                  </p>
                )}
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="wiz-store">
                  {orderType === "upphamtning" ? "Hämtningsbutik" : "Butik som skickar"}
                </Label>
                <Select value={pickupStoreId} onValueChange={setPickupStoreId}>
                  <SelectTrigger id="wiz-store" className="h-12">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {allowedStores.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {pickupStoreId !== storeId && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Ordern sparas på {pickupStoreName} och priser hämtas därifrån.
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="wiz-date">
                  {orderType === "upphamtning" ? "Hämtningsdatum" : "Leveransdatum"}
                </Label>
                <Input
                  id="wiz-date"
                  type="date"
                  className="h-12"
                  value={wantedDate}
                  onChange={(e) => setWantedDate(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="wiz-time">
                  {orderType === "upphamtning" ? "Hämtningstid" : "Tid"}
                </Label>
                <Input
                  id="wiz-time"
                  type="time"
                  className="h-12"
                  value={wantedTime}
                  onChange={(e) => setWantedTime(e.target.value)}
                />
              </div>

              {needsDeliveryAddress(orderType) && (
                <>
                  <div className="sm:col-span-2">
                    <Label htmlFor="wiz-street">Gatuadress</Label>
                    <Input
                      id="wiz-street"
                      className="h-12"
                      value={address.street}
                      onChange={(e) => setAddress({ ...address, street: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label htmlFor="wiz-zip">Postnummer</Label>
                    <Input
                      id="wiz-zip"
                      className="h-12"
                      value={address.postal_code}
                      onChange={(e) => setAddress({ ...address, postal_code: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label htmlFor="wiz-city">Ort</Label>
                    <Input
                      id="wiz-city"
                      className="h-12"
                      value={address.city}
                      onChange={(e) => setAddress({ ...address, city: e.target.value })}
                    />
                  </div>
                </>
              )}
              <div className="sm:col-span-2">
                <Label>
                  Vem lägger in beställningen? <span className="text-destructive">*</span>
                </Label>
                <StaffPicker
                  storeId={pickupStoreId}
                  staffId={receivedBy?.staffId ?? null}
                  onChange={setReceivedBy}
                  placeholder="Välj vem som tar emot beställningen"
                />
                {!receivedBy && (
                  <p className="pt-1 text-xs text-destructive">Obligatoriskt — välj person.</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="wiz-note">
                  {orderType === "upphamtning"
                    ? "Anteckning till hämtningen"
                    : "Anteckning till leveransen"}
                </Label>
                <Textarea
                  id="wiz-note"
                  placeholder="t.ex. ring innan avhämtning, extra is"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>


              <div className="space-y-2 sm:col-span-2">
                <div className="rounded-md bg-muted p-3 text-xs">
                  {window_.closed
                    ? `Stängt ${weekdayName(wantedDate)} — ${window_.sourceLabel}`
                    : window_.open && window_.close
                      ? `Öppet ${weekdayName(wantedDate)} ${window_.open}–${window_.close} (${window_.sourceLabel})`
                      : "Öppettider är inte upplagda för butiken."}
                </div>
                {capacity.blocking && (
                  <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm font-semibold">
                    {capacity.blocking}
                  </div>
                )}
                {capacity.warnings.map((w) => (
                  <div
                    key={w}
                    className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm"
                  >
                    {w}
                  </div>
                ))}
              </div>

              <div className="sm:col-span-2">
                <Button
                  type="button"
                  variant="ghost"
                  className="h-9 px-0 text-xs text-muted-foreground"
                  onClick={() => setShowMore((v) => !v)}
                >
                  Mer{" "}
                  {showMore ? (
                    <ChevronUp className="ml-1 h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="ml-1 h-3.5 w-3.5" />
                  )}
                </Button>
              </div>

              {showMore && (
                <>
                  <div>
                    <Label htmlFor="wiz-category">Kategori</Label>
                    <Select value={category} onValueChange={setCategory}>
                      <SelectTrigger id="wiz-category" className="h-12">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="vanlig">Vanlig order</SelectItem>
                        <SelectItem value="catering">Catering</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {category === "catering" && (
                    <div>
                      <Label htmlFor="wiz-guests">Antal gäster</Label>
                      <Input
                        id="wiz-guests"
                        inputMode="numeric"
                        className="h-12"
                        value={guestCount}
                        onChange={(e) => setGuestCount(e.target.value)}
                      />
                    </div>
                  )}
                  <div>
                    <Label htmlFor="wiz-status">Status</Label>
                    <Select value={status} onValueChange={setStatus}>
                      <SelectTrigger id="wiz-status" className="h-12">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ny">Ny order</SelectItem>
                        <SelectItem value="forfragan">Förfrågan (reserverar inget)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="wiz-source">Källa</Label>
                    <Select value={source} onValueChange={setSource}>
                      <SelectTrigger id="wiz-source" className="h-12">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="telefon">Telefon</SelectItem>
                        <SelectItem value="i_butik">I butik</SelectItem>
                        <SelectItem value="epost">E-post</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="wiz-allergy">Allergianmärkning</Label>
                    <Input
                      id="wiz-allergy"
                      className="h-12"
                      value={allergyNote}
                      onChange={(e) => setAllergyNote(e.target.value)}
                      placeholder="t.ex. äggallergi"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label>Undvik dessa allergener</Label>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {ALLERGENS.map((a) => {
                        const on = excludedAllergens.includes(a.key);
                        return (
                          <button
                            key={a.key}
                            type="button"
                            onClick={() =>
                              setExcludedAllergens((prev) =>
                                on ? prev.filter((x) => x !== a.key) : [...prev, a.key],
                              )
                            }
                            className={`rounded-full border px-3 py-2 text-xs ${
                              on
                                ? "border-destructive bg-destructive/10 font-semibold text-destructive"
                                : "border-border text-muted-foreground"
                            }`}
                          >
                            {a.label}
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Systemet varnar när en vara innehåller något av dessa. Varning, ingen spärr.
                    </p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        )}

        {/* ------------------------------------------ steg 4: bekräfta */}
        {step === 4 && (
          <div className="space-y-3">
            <Card>
              <CardContent className="space-y-1 p-4 text-sm">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-base font-semibold">{customer?.name}</div>
                    <div className="text-muted-foreground">{customer?.phone}</div>
                  </div>
                  <Button variant="ghost" size="sm" className="h-8" onClick={() => setStep(2)}>
                    Ändra
                  </Button>
                </div>
                <div className="flex items-start justify-between pt-2">
                  <div>
                    <div>
                      Hämtning i {pickupStoreName} {wantedDate}
                      {wantedTime ? ` kl ${wantedTime}` : ""}
                    </div>
                    {note && <div className="text-muted-foreground">{note}</div>}
                    {allergyNote && <div className="font-semibold">Allergi: {allergyNote}</div>}
                  </div>
                  <Button variant="ghost" size="sm" className="h-8" onClick={() => setStep(3)}>
                    Ändra
                  </Button>
                </div>
              </CardContent>
            </Card>

            {allergenConflicts.length > 0 && (
              <div className="space-y-1">
                {allergenConflicts.map((c) => (
                  <div
                    key={c.key}
                    className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm"
                  >
                    {c.message}
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>
                {lines.length} {lines.length === 1 ? "produkt" : "produkter"}
              </span>
              <Button variant="ghost" size="sm" className="h-8" onClick={() => setStep(1)}>
                Ändra
              </Button>
            </div>
            <div className="space-y-1">
              {lines.map((l) => (
                <div
                  key={l.key}
                  className="flex items-center justify-between gap-3 rounded border border-border px-3 py-2 text-xs"
                >
                  <span className="min-w-0 flex-1 truncate">{l.productName}</span>
                  <span className="font-mono tabular-nums">
                    {qtyText(l.quantity_ordered, l.unit)} {l.unit}
                  </span>
                  <span className="w-20 text-right font-mono tabular-nums text-muted-foreground">
                    {l.estimated_price_per_unit != null
                      ? `${nf(Number(l.estimated_price_per_unit))} ${currency}`
                      : "—"}
                  </span>
                  <span className="w-24 text-right font-mono tabular-nums">
                    {l.estimated_price_per_unit != null
                      ? `${nf(
                          Number(l.quantity_ordered || 0) * Number(l.estimated_price_per_unit),
                        )} ${currency}`
                      : "—"}
                  </span>
                </div>
              ))}
            </div>
            <div className="rounded-md bg-muted p-3 text-sm">
              <div className="flex justify-between font-semibold">
                <span>Uppskattat pris</span>
                <span className="font-mono tabular-nums">{nf(estimatedTotal)} {currency}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Uppskattat pris. Dagens pris gäller vid hämtning.
              </p>
            </div>
          </div>
        )}
        </div>

        <DialogFooter className="shrink-0 gap-2 border-t border-border px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:justify-between sm:px-6">
          <Button variant="ghost" className="h-12" onClick={() => onOpenChange(false)}>
            Avbryt
          </Button>
          <div className="flex gap-2">
            {step > 1 && (
              <Button variant="outline" className="h-12" onClick={() => setStep(step - 1)}>
                <ArrowLeft className="mr-2 h-4 w-4" /> Föregående
              </Button>
            )}
            {step < 4 ? (
              <Button className="h-12" onClick={goNext}>
                Fortsätt <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            ) : (
              <Button className="h-12" onClick={submit} disabled={createOrder.isPending}>
                <Check className="mr-2 h-4 w-4" /> Skapa order
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
      </Dialog>

      <RetailCustomerDialog
        open={customerDialog}
        onOpenChange={setCustomerDialog}
        editing={null}
        storeId={pickupStoreId}
        onCreated={(c) => {
          setCustomer(c);
          setCustomerSearch("");
        }}
      />
    </>
  );
}

