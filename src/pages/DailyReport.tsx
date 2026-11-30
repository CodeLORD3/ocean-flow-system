import { TargetVsActual } from "@/components/reports/TargetVsActual";
import { isoWeekOf } from "@/hooks/useStoreTargets";
import { useWeeklyStoreReports } from "@/hooks/useWeeklyStoreReports";
import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Trash2, Loader2, Receipt, UserPlus, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useSite } from "@/contexts/SiteContext";
import { useStores } from "@/hooks/useStores";
import { currencyLabel as curLabel, defaultVatFor } from "@/lib/reportCurrency";
import { getStoreCurrency } from "@/lib/currency";
import { useTabs } from "@/contexts/TabsContext";
import { useStaff } from "@/hooks/useStaff";
import { useStaffAuth } from "@/contexts/StaffAuthContext";
import { useShiftsForDate, shiftTimeValue } from "@/hooks/useStaffShifts";
import {
  useDailyReport,
  useSaveDailyReport,
  todayIso,
  formatWeekdayDate,
  type WasteItem,
} from "@/hooks/useDailyReport";
import { usePosDaySummary, usePosRealtime } from "@/hooks/usePosLive";
import { PosSalesCard } from "@/components/dailyreport/PosSalesCard";
import { fetchHaccpStatus, useHaccpStatus } from "@/hooks/useHaccpDay";
import { HACCP_BLOCK_MESSAGE, haccpBlocked } from "@/lib/haccp";

const REASONS = ["Utgångsdatum", "Kvalitet", "Skadad", "Annat"];
const DEVIATIONS = [
  { value: "none", label: "Ingen avvikelse" },
  { value: "Sjukdom", label: "Sjukdom" },
  { value: "Extra personal", label: "Extra personal" },
  { value: "Utbildning", label: "Utbildning" },
];

type StaffRow = {
  active: boolean;
  start: string;
  end: string;
  deviation: string;
  note: string;
};

const emptyRow: StaffRow = { active: false, start: "", end: "", deviation: "none", note: "" };

function num(v: string): number | null {
  if (v.trim() === "") return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** Tillåter siffror och ett decimaltecken medan man skriver, t.ex. "1," eller "1.5". */
function decText(v: string): string {
  const cleaned = v.replace(/[^\d.,]/g, "");
  const i = cleaned.search(/[.,]/);
  if (i === -1) return cleaned;
  return cleaned.slice(0, i + 1) + cleaned.slice(i + 1).replace(/[.,]/g, "");
}

function hoursBetween(start: string, end: string) {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  if ([sh, sm, eh, em].some((x) => !Number.isFinite(x))) return 0;
  let mins = eh * 60 + em - (sh * 60 + sm);
  if (mins < 0) mins += 24 * 60;
  return mins / 60;
}

export default function DailyReport() {
  const date = todayIso();
  const { activeStoreId, activeStoreName } = useSite();
  const { data: haccpStatus } = useHaccpStatus(activeStoreId, date);
  const haccpIsBlocked = haccpBlocked(haccpStatus);
  const { switchTab } = useTabs();
  const { staff: me } = useStaffAuth();
  const { data: storeStaff = [] } = useStaff(activeStoreId || undefined);
  const { data: allStaff = [] } = useStaff();
  const { data: shifts = [] } = useShiftsForDate(activeStoreId, date);
  const { data: existing, isLoading } = useDailyReport(activeStoreId, date);
  const save = useSaveDailyReport();
  // Kassan (egna kassor + externa Nimpos-kassor) är grunden för rapporten.
  usePosRealtime(true);
  const { data: pos } = usePosDaySummary(activeStoreId, date);
  const currentWeek = isoWeekOf(new Date(`${date}T12:00:00`));
  const { data: weekReports = [] } = useWeeklyStoreReports();
  const weekRow = weekReports.find(
    (r) => r.store_id === activeStoreId && r.iso_year === currentWeek.iso_year && r.iso_week === currentWeek.iso_week,
  );
  // Butikens valuta styr både momssats och hur beloppen skrivs i rapporten.
  const { data: stores = [] } = useStores();
  const store = stores.find((s) => s.id === activeStoreId);
  const currency = getStoreCurrency(store as any).toUpperCase();
  const defaultVat = defaultVatFor(currency);
  const currencyLabel = curLabel(currency);


  const [gross, setGross] = useState("");
  const [net, setNet] = useState("");
  const [receipts, setReceipts] = useState("");
  const [largest, setLargest] = useState("");
  const [staffRows, setStaffRows] = useState<Record<string, StaffRow>>({});
  const [extraIds, setExtraIds] = useState<string[]>([]);
  const [waste, setWaste] = useState<WasteItem[]>([]);
  const [wasteRaw, setWasteRaw] = useState<Record<string, string>>({});
  const [comment, setComment] = useState("");
  const [vatPct, setVatPct] = useState("6");
  const [hydrated, setHydrated] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  /** True så snart momssatsen är ändrad för hand eller läst ur ett utkast. */
  const vatTouched = useRef(false);

  // Nollställ formuläret när butik eller datum byts — inget följer med mellan butiker.
  const scopeKey = `${activeStoreId ?? ""}|${date}`;
  const scopeRef = useRef(scopeKey);
  useEffect(() => {
    if (scopeRef.current === scopeKey) return;
    scopeRef.current = scopeKey;
    setGross("");
    setNet("");
    setReceipts("");
    setLargest("");
    setStaffRows({});
    setExtraIds([]);
    setWaste([]);
    setComment("");
    setShowErrors(false);
    setHydrated(false);
  }, [scopeKey]);

  // ── Utkast: allt man skrivit ligger kvar om man byter sida och kommer tillbaka ──
  const draftKey = `dagsrapport-utkast:${scopeKey}`;

  /** Läs in sparat utkast när butik/datum är känt — före serverns värden. */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const d = JSON.parse(raw) as Record<string, any>;
      if (typeof d.gross === "string") setGross(d.gross);
      if (typeof d.net === "string") setNet(d.net);
      if (typeof d.receipts === "string") setReceipts(d.receipts);
      if (typeof d.largest === "string") setLargest(d.largest);
      if (typeof d.comment === "string") setComment(d.comment);
      if (typeof d.vatPct === "string") { setVatPct(d.vatPct); vatTouched.current = true; }
      if (d.staffRows && typeof d.staffRows === "object") setStaffRows(d.staffRows);
      if (Array.isArray(d.extraIds)) setExtraIds(d.extraIds);
      if (Array.isArray(d.waste)) setWaste(d.waste);
      setHydrated(true);
    } catch {
      /* trasigt utkast ignoreras */
    }
  }, [draftKey]);

  /** Spara utkastet vid varje ändring så inget tappas när man lämnar sidan. */
  useEffect(() => {
    if (!hydrated || !activeStoreId) return;
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({ gross, net, receipts, largest, comment, vatPct, staffRows, extraIds, waste }),
      );
    } catch {
      /* fullt lagringsutrymme får inte stoppa arbetet */
    }
  }, [hydrated, activeStoreId, draftKey, gross, net, receipts, largest, comment, vatPct, staffRows, extraIds, waste]);

  /**
   * Brutto och netto räknas ut ur varandra med butikens momssats.
   * Fältet man skriver i styr — det andra fylls i automatiskt.
   */
  const vatRate = useMemo(() => {
    const r = num(vatPct);
    return r != null && r >= 0 && r < 100 ? r : 0;
  }, [vatPct]);

  const grossToNet = (v: string) => {
    const g = num(v);
    if (g == null) return "";
    return (g / (1 + vatRate / 100)).toFixed(2);
  };
  const netToGross = (v: string) => {
    const n = num(v);
    if (n == null) return "";
    return (n * (1 + vatRate / 100)).toFixed(2);
  };

  const onGrossChange = (v: string) => {
    const t = decText(v);
    setGross(t);
    setNet(grossToNet(t));
  };
  const onNetChange = (v: string) => {
    const t = decText(v);
    setNet(t);
    setGross(netToGross(t));
  };

  /** Enter hoppar till nästa fält istället för att skicka formuläret. */
  const handleFormKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if (e.key !== "Enter") return;
    const target = e.target as HTMLElement;
    if (target.tagName === "TEXTAREA") return;
    if (!(target instanceof HTMLInputElement)) return;
    e.preventDefault();
    const form = formRef.current;
    if (!form) return;
    const fields = Array.from(
      form.querySelectorAll<HTMLInputElement>("input"),
    ).filter((el) => !el.disabled && !el.readOnly && el.type !== "hidden" && el.offsetParent !== null);
    const i = fields.indexOf(target);
    const next = fields[i + 1];
    if (next) {
      next.focus();
      next.select?.();
    } else {
      target.blur();
    }
  };

  // Personer som visas: butikens personal + instämplade + tillagda + de i sparad rapport
  const shiftByStaff = useMemo(() => {
    const m = new Map<string, { start: string; end: string }>();
    shifts.forEach((s) => {
      m.set(s.staff_id, {
        start: shiftTimeValue(s.clocked_in_at),
        end: shiftTimeValue(s.clocked_out_at),
      });
    });
    return m;
  }, [shifts]);

  const listedStaff = useMemo(() => {
    const ids = new Set<string>([
      ...storeStaff.map((s) => s.id),
      ...shifts.map((s) => s.staff_id),
      ...extraIds,
      ...Object.keys(staffRows),
    ]);
    return allStaff
      .filter((s) => ids.has(s.id))
      .sort((a, b) => a.first_name.localeCompare(b.first_name, "sv"));
  }, [storeStaff, shifts, extraIds, staffRows, allStaff]);

  const addableStaff = useMemo(
    () => allStaff.filter((s) => !listedStaff.some((l) => l.id === s.id)),
    [allStaff, listedStaff],
  );

  useEffect(() => {
    if (isLoading || hydrated) return;
    if (existing) {
      setGross(existing.gross_sales != null ? String(existing.gross_sales) : "");
      setNet(existing.net_sales != null ? String(existing.net_sales) : "");
      setReceipts(existing.receipt_count != null ? String(existing.receipt_count) : "");
      setLargest(existing.largest_sale != null ? String(existing.largest_sale) : "");
      const rows: Record<string, StaffRow> = {};
      (existing.staff_entries || []).forEach((e) => {
        rows[e.staff_id] = {
          active: true,
          start: e.start || "",
          end: e.end || "",
          deviation: e.deviation || "none",
          note: e.deviation_note || "",
        };
      });
      setStaffRows(rows);
      setWaste(existing.waste_items || []);
      setComment(existing.comment || "");
    }
    setHydrated(true);
  }, [existing, isLoading, hydrated]);

  // Momssatsen följer butiken: 2,6 % i Schweiz, 6 % i Sverige.
  useEffect(() => {
    if (vatTouched.current) return;
    setVatPct(String(defaultVat).replace(".", ","));
  }, [defaultVat]);

  // Förifyll instämplingstider som grund där inget är ifyllt
  useEffect(() => {
    if (!hydrated || shiftByStaff.size === 0) return;
    setStaffRows((prev) => {
      const next = { ...prev };
      let changed = false;
      shiftByStaff.forEach((t, staffId) => {
        const cur = next[staffId];
        if (!cur) {
          next[staffId] = { ...emptyRow, active: true, start: t.start, end: t.end };
          changed = true;
        } else if (!cur.start && t.start) {
          next[staffId] = { ...cur, active: true, start: t.start, end: cur.end || t.end };
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [hydrated, shiftByStaff]);

  const avgBasket = useMemo(() => {
    const g = num(gross);
    const r = num(receipts);
    if (!g || !r) return null;
    return g / r;
  }, [gross, receipts]);

  const totalHours = useMemo(
    () =>
      Object.values(staffRows).reduce(
        (sum, r) => sum + (r.active ? hoursBetween(r.start, r.end) : 0),
        0,
      ),
    [staffRows],
  );

  const wasteWeight = waste.reduce((s, w) => s + (w.weight_kg || 0), 0);
  const wasteValue = waste.reduce((s, w) => s + (w.value_sek || 0), 0);
  const wastePct = useMemo(() => {
    const n = num(net);
    if (!n) return null;
    return (wasteValue / n) * 100;
  }, [net, wasteValue]);

  const setRow = (id: string, patch: Partial<StaffRow>) =>
    setStaffRows((prev) => ({
      ...prev,
      [id]: { ...emptyRow, ...prev[id], ...patch },
    }));

  const missing = useMemo(() => {
    const m = {
      gross: num(gross) == null,
      net: num(net) == null,
      receipts: num(receipts) == null,
      staffTimes: Object.values(staffRows).some((r) => r.active && (!r.start || !r.end)),
    };
    return { ...m, any: Object.values(m).some(Boolean) };
  }, [gross, net, receipts, staffRows]);

  const errCls = (bad: boolean) =>
    showErrors && bad ? "border-destructive ring-1 ring-destructive/40" : "";

  /** Skriv in kassans siffror i formuläret (kan alltid ändras manuellt efteråt). */
  const applyPos = () => {
    if (!pos) return;
    setGross(String(pos.gross_sales));
    setNet(String(pos.net_sales));
    setReceipts(String(pos.receipt_count));
    setLargest(String(pos.largest_sale));
    toast.success("Kassans siffror inlagda");
  };

  // Förifyll automatiskt när rapporten är tom och kassan har data.
  useEffect(() => {
    if (!hydrated || !pos || pos.receipt_count === 0) return;
    if (gross || net || receipts || largest) return;
    setGross(String(pos.gross_sales));
    setNet(String(pos.net_sales));
    setReceipts(String(pos.receipt_count));
    setLargest(String(pos.largest_sale));
  }, [hydrated, pos, gross, net, receipts, largest]);

  /** Kassans siffror: sparad avstämning/Z-rapport i första hand, annars livekassan. */
  const posRef = useMemo(() => {
    const e = existing as any;
    if (e?.pos_source && e.pos_gross_sales != null) {
      return { gross: Number(e.pos_gross_sales), net: e.pos_net_sales != null ? Number(e.pos_net_sales) : null,
               receipts: e.pos_receipt_count != null ? Number(e.pos_receipt_count) : null, source: String(e.pos_source) };
    }
    if (pos && pos.receipt_count > 0) {
      return { gross: pos.gross_sales, net: pos.net_sales, receipts: pos.receipt_count, source: "Kassan live" };
    }
    return null;
  }, [existing, pos]);

  const posHint = (staffVal: number | null, posVal: number | null | undefined, decimals = 2) => {
    if (!posRef || posVal == null) return null;
    const diffPct = staffVal != null && posVal !== 0 ? Math.abs(staffVal - posVal) / Math.abs(posVal) * 100 : null;
    const flag = diffPct != null && diffPct > 2;
    const fmt = posVal.toLocaleString("sv-SE", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).replace(/\u00a0/g, " ");
    return (
      <p className={cn("text-[11px] font-mono tabular-nums", flag ? "text-destructive font-medium" : "text-muted-foreground")}>
        Kassan: {fmt}
        {diffPct != null && ` · diff ${diffPct.toFixed(1).replace(".", ",")} %`}
        {flag && " — över 2 %"}
      </p>
    );
  };

  // Diff mot kassan så manuella överskrivningar syns tydligt.
  const posDiff = useMemo(() => {
    if (!pos || pos.receipt_count === 0) return [];
    const rows: { field: string; report: number | null; pos: number }[] = [];
    const cmp = (field: string, val: number | null, posVal: number) => {
      if (val != null && Math.abs(val - posVal) > 0.5) rows.push({ field, report: val, pos: posVal });
    };
    cmp("Brutto", num(gross), pos.gross_sales);
    cmp("Netto", num(net), pos.net_sales);
    cmp("Antal köp", num(receipts), pos.receipt_count);
    return rows;
  }, [pos, gross, net, receipts, largest]);


  const staffName = (id: string) => {
    const s = allStaff.find((x) => x.id === id);
    return s ? `${s.first_name} ${s.last_name}` : "";
  };

  const handleSave = async () => {
    if (!activeStoreId) {
      toast.error("Ingen butik vald");
      return;
    }
    if (missing.any) {
      setShowErrors(true);
      toast.error("Fyll i alla obligatoriska fält innan du avslutar dagsrapporten");
      return;
    }
    if (haccpBlocked(await fetchHaccpStatus(activeStoreId, date))) {
      toast.error(HACCP_BLOCK_MESSAGE);
      return;
    }
    try {
      const entries = Object.entries(staffRows).filter(
        ([, r]) => r.active || r.deviation !== "none",
      );
      await save.mutateAsync({
        ...(existing?.id ? { id: existing.id } : {}),
        store_id: activeStoreId,
        currency,
        vat_rate: vatRate,
        report_date: date,
        gross_sales: num(gross),
        net_sales: num(net),
        receipt_count: num(receipts) != null ? Math.round(num(receipts)!) : null,
        largest_sale: num(largest),
        // Frys kassans siffror vid stängning så avvikelser går att spåra i efterhand.
        ...(pos && pos.receipt_count > 0 && !String((existing as any)?.pos_source ?? "").startsWith("Z-rapport")
          ? {
              pos_gross_sales: pos.gross_sales,
              pos_net_sales: pos.net_sales,
              pos_receipt_count: pos.receipt_count,
              pos_largest_sale: pos.largest_sale,
              pos_payments: pos.payments,
              pos_vat_breakdown: pos.vat_breakdown,
              pos_source: pos.sources.join(",") || "pos",
              pos_snapshot_at: new Date().toISOString(),
            }
          : {}),
        staff_entries: entries.map(([staff_id, r]) => ({
          staff_id,
          start: r.active ? r.start : "",
          end: r.active ? r.end : "",
          ...(r.deviation !== "none" ? { deviation: r.deviation } : {}),
          ...(r.note.trim() ? { deviation_note: r.note.trim() } : {}),
        })),
        staff_notes:
          entries
            .filter(([, r]) => r.deviation !== "none")
            .map(
              ([id, r]) =>
                `${staffName(id)}: ${r.deviation}${r.note.trim() ? ` (${r.note.trim()})` : ""}`,
            )
            .join(", ") || null,
        waste_items: waste.filter((w) => w.item.trim() !== ""),
        comment: comment.trim() || null,
        created_by: me ? `${me.first_name} ${me.last_name}` : null,
      });
      try {
        localStorage.removeItem(draftKey);
      } catch {
        /* ignoreras */
      }
      toast.success("Dagsrapport sparad");
      switchTab("/organisation");
    } catch (e: any) {
      toast.error(e.message || "Kunde inte spara dagsrapporten");
    }
  };

  return (
    <div className="pb-24">
      {haccpIsBlocked && <div role="alert" className="mb-4 space-y-3 rounded-md border border-warning bg-card p-4">
        <p className="font-medium">{HACCP_BLOCK_MESSAGE}</p>
        <Button variant="outline" className="min-h-11" onClick={() => switchTab("/haccp")}>Öppna HACCP dagsjournal</Button>
      </div>}
      <div className="space-y-1 mb-4">
        <p className="text-xs text-muted-foreground">Hem › Rapporter › Dagsrapport</p>
        <h1 className="font-heading text-xl md:text-2xl text-foreground flex items-center gap-2">
          <Receipt className="h-5 w-5 text-primary" />
          {existing ? "Dagsrapport" : "Ny dagsrapport"} — {formatWeekdayDate(date)}
        </h1>
        <p className="text-sm text-muted-foreground">
          Fyll i dagens försäljning, personal och svinn. Tryck Enter för att hoppa till nästa fält.
          {activeStoreName ? ` (${activeStoreName})` : ""}
        </p>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 text-muted-foreground text-sm">
          <Loader2 className="h-4 w-4 animate-spin" /> Laddar…
        </div>
      ) : (
        <form
          ref={formRef}
          onSubmit={(e) => e.preventDefault()}
          onKeyDown={handleFormKeyDown}
          className="space-y-4"
        >
          {/* Kassan live — grund för stängningsrapporten */}
          {pos && <PosSalesCard summary={pos} onApply={applyPos} diff={posDiff} />}

          {activeStoreId && currentWeek && (
            <Card className="shadow-card">
              <CardContent className="pb-3 pt-3">
                <TargetVsActual
                  storeId={activeStoreId}
                  isoYear={currentWeek.iso_year}
                  isoWeek={currentWeek.iso_week}
                  actual={Number(weekRow?.total_sales_sek ?? 0)}
                  cur={currencyLabel}
                  label={`Vecka ${currentWeek.iso_week} hittills mot veckomål`}
                />
              </CardContent>
            </Card>
          )}

          {/* Försäljning */}
          <Card className="shadow-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-heading">Försäljning</CardTitle>
              {posRef && (
                <p className="text-[11px] text-muted-foreground">Kassans siffror under varje fält · källa: {posRef.source}</p>
              )}
            </CardHeader>
            <CardContent className="flex flex-col gap-3 max-w-md">
              <div className="space-y-1">
                <Label className="text-xs">Bruttoförsäljning ({currencyLabel}) *</Label>
                <Input
                  className={cn("h-11 text-base font-mono tabular-nums", errCls(missing.gross))}
                  inputMode="decimal"
                  enterKeyHint="next"
                  autoComplete="off"
                  value={gross}
                  onChange={(e) => onGrossChange(e.target.value)}
                />
                {posHint(num(gross), posRef?.gross)}
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Nettoförsäljning ({currencyLabel}) *</Label>
                <Input
                  className={cn("h-11 text-base font-mono tabular-nums", errCls(missing.net))}
                  inputMode="decimal"
                  enterKeyHint="next"
                  autoComplete="off"
                  value={net}
                  onChange={(e) => onNetChange(e.target.value)}
                />
                {posHint(num(net), posRef?.net)}
                <p className="text-[11px] text-muted-foreground">
                  Brutto och netto räknas ut åt varandra med {vatPct || "0"} % moms.
                </p>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Moms (%)</Label>
                <Input
                  className="h-11 w-28 text-base font-mono tabular-nums"
                  inputMode="decimal"
                  autoComplete="off"
                  value={vatPct}
                  onChange={(e) => { vatTouched.current = true; setVatPct(decText(e.target.value)); }}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Antal kvitton *</Label>
                <Input
                  className={cn("h-11 text-base font-mono tabular-nums", errCls(missing.receipts))}
                  inputMode="numeric"
                  enterKeyHint="next"
                  autoComplete="off"
                  value={receipts}
                  onChange={(e) => setReceipts(e.target.value)}
                />
                {posHint(num(receipts), posRef?.receipts, 0)}
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Snittköp ({currencyLabel})</Label>
                <Input
                  readOnly
                  tabIndex={-1}
                  className="h-11 text-base font-mono tabular-nums bg-muted/50"
                  value={avgBasket != null ? avgBasket.toFixed(2) : ""}
                />
              </div>
              {showErrors && (missing.gross || missing.net || missing.receipts) && (
                <p className="text-xs text-destructive">Fälten märkta * måste fyllas i.</p>
              )}
            </CardContent>
          </Card>

          {/* Personal */}
          <Card className="shadow-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-heading">Personal som arbetade</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {listedStaff.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Ingen personal registrerad för butiken.
                </p>
              )}
              <div className="divide-y divide-border">
                {listedStaff.map((s) => {
                  const row = staffRows[s.id] || emptyRow;
                  const stamped = shiftByStaff.get(s.id);
                  return (
                    <div key={s.id} className="py-2.5 space-y-2">
                      <div className="flex flex-wrap items-center gap-3">
                        <Switch
                          checked={row.active}
                          onCheckedChange={(v) => setRow(s.id, { active: v })}
                        />
                        <span className="text-sm text-foreground min-w-[9rem]">
                          {s.first_name} {s.last_name}
                        </span>
                        {stamped && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            Stämplad {stamped.start || "–"}
                            {stamped.end ? `–${stamped.end}` : " (pågår)"}
                          </span>
                        )}
                        {row.active && (
                          <div className="flex items-center gap-2">
                            <Input
                              type="time"
                              enterKeyHint="next"
                              className={cn("w-28 h-11 text-base font-mono", errCls(!row.start))}
                              value={row.start}
                              onChange={(e) => setRow(s.id, { start: e.target.value })}
                            />
                            <span className="text-muted-foreground text-xs">–</span>
                            <Input
                              type="time"
                              enterKeyHint="next"
                              className={cn("w-28 h-11 text-base font-mono", errCls(!row.end))}
                              value={row.end}
                              onChange={(e) => setRow(s.id, { end: e.target.value })}
                            />
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pl-11">
                        <Select
                          value={row.deviation}
                          onValueChange={(v) => setRow(s.id, { deviation: v })}
                        >
                          <SelectTrigger className="w-44 h-9">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {DEVIATIONS.map((d) => (
                              <SelectItem key={d.value} value={d.value}>
                                {d.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {row.deviation !== "none" && (
                          <Input
                            className="h-9 text-base flex-1 min-w-[10rem]"
                            enterKeyHint="next"
                            placeholder={`Anledning / kommentar (${row.deviation.toLowerCase()})`}
                            value={row.note}
                            onChange={(e) => setRow(s.id, { note: e.target.value })}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {addableStaff.length > 0 && (
                <div className="flex items-center gap-2 pt-1">
                  <UserPlus className="h-4 w-4 text-muted-foreground" />
                  <Select
                    value=""
                    onValueChange={(id) => {
                      setExtraIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
                      setRow(id, { active: true, deviation: "Extra personal" });
                    }}
                  >
                    <SelectTrigger className="w-64 h-9">
                      <SelectValue placeholder="Lägg till person från systemet" />
                    </SelectTrigger>
                    <SelectContent>
                      {addableStaff.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.first_name} {s.last_name}
                          {s.stores?.name ? ` — ${s.stores.name}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="rounded-md border border-border bg-muted/30 px-3 py-2 inline-block">
                <p className="text-[11px] text-muted-foreground">Totalt arbetade timmar</p>
                <p className="font-mono tabular-nums text-lg text-foreground">
                  {totalHours.toFixed(2)}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Svinn */}
          <Card className="shadow-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-heading">Svinn / Kastade varor</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground">
                      <th className="py-1 pr-2 font-medium">Vara</th>
                      <th className="py-1 pr-2 font-medium">Vikt (kg)</th>
                      <th className="py-1 pr-2 font-medium">Värde ({currencyLabel})</th>
                      <th className="py-1 pr-2 font-medium">Anledning</th>
                      <th className="py-1" />
                    </tr>
                  </thead>
                  <tbody>
                    {waste.map((w, i) => (
                      <tr key={i} className="border-t border-border">
                        <td className="py-1.5 pr-2">
                          <Input
                            className="h-11 text-base"
                            enterKeyHint="next"
                            value={w.item}
                            onChange={(e) =>
                              setWaste((prev) =>
                                prev.map((x, j) => (j === i ? { ...x, item: e.target.value } : x)),
                              )
                            }
                          />
                        </td>
                        <td className="py-1.5 pr-2">
                          <Input
                            className="w-24 h-11 text-base font-mono tabular-nums"
                            inputMode="decimal"
                            enterKeyHint="next"
                            value={wasteRaw[`w${i}`] ?? (w.weight_kg ?? "")}
                            onChange={(e) => {
                              const t = decText(e.target.value);
                              setWasteRaw((p) => ({ ...p, [`w${i}`]: t }));
                              setWaste((prev) =>
                                prev.map((x, j) => (j === i ? { ...x, weight_kg: num(t) } : x)),
                              );
                            }}
                            onBlur={() => setWasteRaw((p) => { const n = { ...p }; delete n[`w${i}`]; return n; })}
                          />
                        </td>
                        <td className="py-1.5 pr-2">
                          <Input
                            className="w-24 h-11 text-base font-mono tabular-nums"
                            inputMode="decimal"
                            enterKeyHint="next"
                            value={wasteRaw[`v${i}`] ?? (w.value_sek ?? "")}
                            onChange={(e) => {
                              const t = decText(e.target.value);
                              setWasteRaw((p) => ({ ...p, [`v${i}`]: t }));
                              setWaste((prev) =>
                                prev.map((x, j) => (j === i ? { ...x, value_sek: num(t) } : x)),
                              );
                            }}
                            onBlur={() => setWasteRaw((p) => { const n = { ...p }; delete n[`v${i}`]; return n; })}
                          />

                        </td>
                        <td className="py-1.5 pr-2">
                          <Select
                            value={w.reason || undefined}
                            onValueChange={(v) =>
                              setWaste((prev) => prev.map((x, j) => (j === i ? { ...x, reason: v } : x)))
                            }
                          >
                            <SelectTrigger className="w-40">
                              <SelectValue placeholder="Välj" />
                            </SelectTrigger>
                            <SelectContent>
                              {REASONS.map((r) => (
                                <SelectItem key={r} value={r}>
                                  {r}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="py-1.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setWaste((prev) => prev.filter((_, j) => j !== i))}
                          >
                            <Trash2 className="h-4 w-4 mr-1" /> Ta bort
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setWaste((prev) => [...prev, { item: "", weight_kg: null, value_sek: null, reason: "" }])
                }
              >
                <Plus className="h-4 w-4 mr-1" /> Lägg till vara
              </Button>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="rounded-md border border-border bg-muted/30 px-3 py-2">
                  <p className="text-[11px] text-muted-foreground">Total vikt (kg)</p>
                  <p className="font-mono tabular-nums text-lg text-foreground">
                    {wasteWeight.toFixed(2)}
                  </p>
                </div>
                <div className="rounded-md border border-border bg-muted/30 px-3 py-2">
                  <p className="text-[11px] text-muted-foreground">Totalt värde ({currencyLabel})</p>
                  <p className="font-mono tabular-nums text-lg text-foreground">
                    {wasteValue.toLocaleString("sv-SE", { maximumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="rounded-md border border-border bg-muted/30 px-3 py-2">
                  <p className="text-[11px] text-muted-foreground">Svinn %</p>
                  <p className="font-mono tabular-nums text-lg text-foreground">
                    {wastePct != null ? `${wastePct.toFixed(2)} %` : "–"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Kommentar */}
          <Card className="shadow-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-heading">Dagens kommentar</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                rows={4}
                className="text-base"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Fritext om dagen…"
              />
            </CardContent>
          </Card>
        </form>
      )}

      {/* Sticky footer */}
      <div className="sticky bottom-0 -mx-4 mt-4 border-t border-border bg-background/95 px-4 py-3 backdrop-blur flex justify-end gap-2">
        <Button variant="outline" onClick={() => switchTab("/organisation")}>
          Avbryt
        </Button>
        <Button
          onClick={handleSave}
          disabled={save.isPending || haccpIsBlocked}
          variant={showErrors && missing.any ? "destructive" : "default"}
        >
          {save.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
          Spara dagsrapport
        </Button>
      </div>
    </div>
  );
}
