import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { ChevronRight, Printer, Search, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/EmptyState";
import { useActiveUser } from "@/contexts/ActiveUserContext";
import { useStores } from "@/hooks/useStores";
import { useLiveCustomerOrderTotals } from "@/hooks/useLiveCustomerOrderTotals";
import {
  coverageByItem, filterEntries, orderStats, periodRange, totalsByItem,
  type Coverage, type Entry, type ItemTotal, type KindKey, type PeriodKey,
} from "@/lib/customerOrderTotals";
import { groupOrderRows } from "@/lib/orderLineGrouping";
import { esc, fmtQty, printHtml } from "@/lib/productionDone";
import { LiveStatus } from "@/components/orders/LiveCustomerOrdersStrip";
import { fmtCreated, fmtLongDay, shortStoreNames, useLiveCoState } from "@/components/orders/liveCustomerOrdersState";

const PERIODS: { value: PeriodKey; label: string }[] = [
  { value: "today", label: "I dag" }, { value: "tomorrow", label: "I morgon" },
  { value: "7d", label: "7 dagar" }, { value: "all", label: "Alla kommande" },
];
const KINDS: { value: KindKey; label: string }[] = [
  { value: "all", label: "Alla varor" }, { value: "production", label: "Produktionens varor" }, { value: "purchase", label: "Inköp (övriga)" },
];
const NO_MATCH = "Kan inte stämmas av";
const num = "text-right font-mono tabular-nums";

interface Section { key: string; title: string; orderCount: number; items: ItemTotal[] }

const NewBadge = () => <span className="rounded-sm bg-row-warn px-1 text-[10px] font-semibold uppercase text-row-warn-text">Ny</span>;

export function LiveCustomerOrdersTab() {
  const { data, isLoading, error, connected, fetchedAt, refetch } = useLiveCustomerOrderTotals();
  const { data: stores = [] } = useStores();
  const { activeUser } = useActiveUser();
  const userId = activeUser?.id ?? "okand";
  const filters = useLiveCoState((s) => s.filters);
  const setFilters = useLiveCoState((s) => s.setFilters);
  const markSeen = useLiveCoState((s) => s.markSeen);
  const [toggledSections, setToggledSections] = useState<string[]>([]);
  const [openRows, setOpenRows] = useState<string[]>([]);

  // Fliken räknas som sedd när den öppnas och när den lämnas.
  useEffect(() => { markSeen(userId); return () => markSeen(userId); }, [userId, markSeen]);

  const storeNames = useMemo(() => new Map<string, string>(stores.map((s: any) => [s.id, s.name])), [stores]);
  const shortNames = useMemo(() => shortStoreNames(storeNames), [storeNames]);
  const storeName = (id: string) => storeNames.get(id) ?? "Okänd butik";
  const stats = useMemo(() => orderStats(data?.orders ?? []), [data]);
  const storeStats = useMemo(() => [...stats.byStore].sort((a, b) => storeName(a.storeId).localeCompare(storeName(b.storeId), "sv")), [stats, storeNames]);

  const entries = useMemo(() => (data ? filterEntries(data.entries, data.today, filters) : []), [data, filters]);
  const storeIds = useMemo(() => [...new Set(entries.map((e) => e.order.storeId))].sort((a, b) => storeName(a).localeCompare(storeName(b), "sv")), [entries, storeNames]);

  const coverage = useMemo(() => {
    if (!data || filters.mode !== "period") return new Map<string, Coverage>();
    const base = filterEntries(data.entries, data.today, { period: filters.period, storeId: filters.storeId });
    const shop = filters.storeId ? data.shopLines.filter((l) => l.store_id === filters.storeId) : data.shopLines;
    return coverageByItem(base, shop, data.today, periodRange(filters.period, data.today).to);
  }, [data, filters.mode, filters.period, filters.storeId]);

  const sections = useMemo<Section[]>(() => {
    const make = (key: string, title: string, list: Entry[]): Section => ({ key, title, orderCount: new Set(list.map((e) => e.order.id)).size, items: totalsByItem(list) });
    if (filters.mode === "period") return entries.length ? [make("period", "Hela perioden", entries)] : [];
    const byDay = new Map<string, Entry[]>();
    for (const e of entries) byDay.set(e.order.wantedDate, [...(byDay.get(e.order.wantedDate) ?? []), e]);
    return [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([day, list]) => make(day, fmtLongDay(day), list));
  }, [entries, filters.mode]);

  const period = filters.mode === "period";
  const isOpen = (key: string, index: number) => (index < 2) !== toggledSections.includes(key);
  const toggle = (list: string[], key: string) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);
  const newQty = (it: ItemTotal) => it.newToday + it.newYesterday;
  const cols: CSSProperties = { gridTemplateColumns: `minmax(9rem,3.5fr) repeat(${storeIds.length + 4 + (period ? 2 : 0)}, minmax(0,1fr))` };

  const coverageCells = (it: ItemTotal, mobile: boolean) => {
    const c = coverage.get(it.key);
    if (!c) return mobile
      ? <span className="text-muted-foreground">– <span>{NO_MATCH}</span></span>
      : <span className="col-span-2 text-right text-[11px] text-muted-foreground">– <span>{NO_MATCH}</span></span>;
    return mobile
      ? <><span>I butikens order <b className="font-mono tabular-nums">{fmtQty(c.inStoreOrder)}</b></span><span className={c.missing > 0.005 ? "font-semibold text-row-warn-text" : ""}>Saknas i butikens order <b className="font-mono tabular-nums">{fmtQty(c.missing)}</b></span>{c.unmatched > 0.005 && <span className="font-semibold text-row-warn-text"><b className="font-mono tabular-nums">{fmtQty(c.unmatched)}</b> <span>{NO_MATCH}</span></span>}</>
      : <><span className={num}>{fmtQty(c.inStoreOrder)}</span><span className={`${num} ${c.missing > 0.005 ? "font-bold text-row-warn-text" : ""}`}>{fmtQty(c.missing)}{c.unmatched > 0.005 && <span className="block break-words font-sans text-[10px] font-semibold text-row-warn-text">{fmtQty(c.unmatched)} <span>{NO_MATCH}</span></span>}</span></>;
  };

  const itemRow = (sectionKey: string, it: ItemTotal) => {
    const rowKey = `${sectionKey}|${it.key}`;
    const open = openRows.includes(rowKey);
    const fresh = newQty(it);
    return (
      <div key={rowKey} className="border-b border-grid-line last:border-b-0">
        <button type="button" onClick={() => setOpenRows((l) => toggle(l, rowKey))} className="block w-full px-3 py-2 text-left text-sm hover:bg-muted/50" aria-expanded={open}>
          {/* Bred skärm: en kolumn per butik */}
          <span className="hidden items-center gap-x-2 xl:grid" style={cols}>
            <span className="flex min-w-0 items-start gap-1.5">
              <ChevronRight className={`mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-90" : ""}`} />
              <span className="min-w-0 break-words font-medium"><span data-no-translate>{it.name}</span> <span className="text-[11px] font-normal text-muted-foreground" data-no-translate>{it.unit}</span>{it.unlinked && <span className="ml-1.5 rounded-sm bg-muted px-1 text-[10px] font-semibold uppercase text-muted-foreground">Ej kopplad</span>}</span>
            </span>
            <span className={`${num} font-bold`}>{fmtQty(it.total)}</span>
            {storeIds.map((id) => <span key={id} className={`${num} text-muted-foreground`}>{it.byStore[id] ? fmtQty(it.byStore[id]) : ""}</span>)}
            <span className={num}>{fmtQty(it.packed)}</span>
            <span className={`${num} font-semibold`}>{fmtQty(it.remaining)}</span>
            <span className={`${num} flex flex-wrap items-center justify-end gap-1`}>{fresh > 0.005 && <>{fmtQty(fresh)}<NewBadge /></>}</span>
            {period && coverageCells(it, false)}
          </span>
          {/* Mobil och surfplatta: butikerna som brickor under varunamnet */}
          <span className="block xl:hidden">
            <span className="flex items-start justify-between gap-2">
              <span className="flex min-w-0 items-start gap-1.5">
                <ChevronRight className={`mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-90" : ""}`} />
                <span className="min-w-0 break-words font-medium"><span data-no-translate>{it.name}</span>{it.unlinked && <span className="ml-1.5 rounded-sm bg-muted px-1 text-[10px] font-semibold uppercase text-muted-foreground">Ej kopplad</span>}</span>
              </span>
              <span className="shrink-0 font-mono font-bold tabular-nums">{fmtQty(it.total)} <span className="text-[11px] font-normal text-muted-foreground" data-no-translate>{it.unit}</span></span>
            </span>
            <span className="mt-1 flex flex-wrap gap-1 pl-5">
              {storeIds.filter((id) => it.byStore[id]).map((id) => <span key={id} className="rounded-sm bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground"><span data-no-translate>{shortNames.get(id) ?? storeName(id)}</span> <b className="font-mono tabular-nums text-foreground">{fmtQty(it.byStore[id])}</b></span>)}
            </span>
            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 pl-5 text-[12px] text-muted-foreground">
              <span>Packat <b className="font-mono tabular-nums text-foreground">{fmtQty(it.packed)}</b></span>
              <span>Kvar <b className="font-mono tabular-nums text-foreground">{fmtQty(it.remaining)}</b></span>
              {fresh > 0.005 && <span className="flex items-center gap-1">Nytt <b className="font-mono tabular-nums text-foreground">{fmtQty(fresh)}</b><NewBadge /></span>}
              {period && coverageCells(it, true)}
            </span>
          </span>
        </button>
        {open && (
          <div className="divide-y divide-grid-line border-t border-grid-line bg-muted/40 px-3 py-1 pl-8 text-[12px]">
            {it.orders.map((o) => (
              <div key={o.orderId} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-1.5">
                <span className="font-mono font-semibold tabular-nums" data-no-translate>{o.orderNumber}</span>
                <span data-no-translate>{storeName(o.storeId)}</span>
                <span className="text-muted-foreground"><span data-no-translate>{fmtLongDay(o.wantedDate)}</span>{o.wantedTime && <span className="font-mono tabular-nums"> {o.wantedTime}</span>}</span>
                <span>Mängd <b className="font-mono tabular-nums">{fmtQty(o.qty)}</b></span>
                <span>Packat <b className="font-mono tabular-nums">{fmtQty(o.packed)}</b></span>
                <span className="text-muted-foreground">Skapad <span className="font-mono tabular-nums">{fmtCreated(o.createdAt, data?.today ?? "")}</span></span>
                {o.isNew && <NewBadge />}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const header = (
    <div className="hidden items-end gap-x-2 border-b border-grid-line bg-muted px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground xl:grid" style={cols}>
      <span>Vara och enhet</span>
      <span className="text-right">Totalt</span>
      {storeIds.map((id) => <span key={id} className="break-words text-right normal-case" title={storeName(id)} data-no-translate>{shortNames.get(id) ?? storeName(id)}</span>)}
      <span className="text-right">Packat</span>
      <span className="text-right">Kvar</span>
      <span className="text-right">Nytt</span>
      {period && <><span className="break-words text-right">I butikens order</span><span className="break-words text-right">Saknas i butikens order</span></>}
    </div>
  );

  const print = () => {
    const head = `<tr><th>Vara</th><th class="n">Totalt</th><th>Per butik</th><th class="n">Packat</th><th class="n">Kvar</th><th class="n">Nytt</th>${period ? `<th class="n">I butikens order</th><th class="n">Saknas i butikens order</th>` : ""}</tr>`;
    const row = (it: ItemTotal) => {
      const c = coverage.get(it.key);
      const cov = !period ? "" : c ? `<td class="n">${fmtQty(c.inStoreOrder)}</td><td class="n">${fmtQty(c.missing)}${c.unmatched > 0.005 ? `<br>${fmtQty(c.unmatched)} ${NO_MATCH}` : ""}</td>` : `<td class="n" colspan="2">– ${NO_MATCH}</td>`;
      return `<tr><td>${esc(it.name)} (${esc(it.unit)})${it.unlinked ? " · Ej kopplad" : ""}</td><td class="n">${fmtQty(it.total)}</td><td>${storeIds.filter((id) => it.byStore[id]).map((id) => `${esc(storeName(id))}: ${fmtQty(it.byStore[id])}`).join("<br>")}</td><td class="n">${fmtQty(it.packed)}</td><td class="n">${fmtQty(it.remaining)}</td><td class="n">${newQty(it) > 0.005 ? fmtQty(newQty(it)) : ""}</td>${cov}</tr>`;
    };
    const body = sections.map((s) => `<h2>${esc(s.title)} · ${s.orderCount} beställningar · ${s.items.length} varor</h2>${groupOrderRows(s.items).map((g) => `<h3 style="margin:8px 0 2px;font-size:12px">${esc(g.category)}</h3><table>${head}${g.lines.map(row).join("")}</table>`).join("")}`).join("");
    printHtml("Kundbeställningar i butikerna", `<h1>Kundbeställningar i butikerna</h1><p class="m">${esc(PERIODS.find((p) => p.value === filters.period)?.label)} · ${esc(filters.storeId ? storeName(filters.storeId) : "Alla butiker")} · ${esc(KINDS.find((k) => k.value === filters.kind)?.label)} · Utskriven ${esc(new Date().toLocaleString("sv-SE", { timeZone: "Europe/Stockholm" }))}</p>${body}`);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={filters.period} onValueChange={(v) => setFilters({ period: v as PeriodKey })}>
          <SelectTrigger className="h-11 w-full text-sm sm:w-[160px]" aria-label="Period"><SelectValue /></SelectTrigger>
          <SelectContent>{PERIODS.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={filters.storeId ?? "alla"} onValueChange={(v) => setFilters({ storeId: v === "alla" ? null : v })}>
          <SelectTrigger className="h-11 w-full text-sm sm:w-[210px]" aria-label="Butik"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="alla">Alla butiker</SelectItem>{storeStats.map((s) => <SelectItem key={s.storeId} value={s.storeId}>{storeName(s.storeId)}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={filters.kind} onValueChange={(v) => setFilters({ kind: v as KindKey })}>
          <SelectTrigger className="h-11 w-full text-sm sm:w-[200px]" aria-label="Varor"><SelectValue /></SelectTrigger>
          <SelectContent>{KINDS.map((k) => <SelectItem key={k.value} value={k.value}>{k.label}</SelectItem>)}</SelectContent>
        </Select>
        <div className="relative min-w-[180px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Sök vara" value={filters.search} onChange={(e) => setFilters({ search: e.target.value })} className="h-11 pl-9 text-sm" />
        </div>
        <label className="flex h-11 items-center gap-2 rounded-md border border-input px-3 text-sm">
          <Checkbox checked={filters.onlyNew} onCheckedChange={(v) => setFilters({ onlyNew: v === true })} />
          <span>Bara nya</span>
        </label>
        <div className="flex h-11 items-center rounded-md border border-input p-1" role="group" aria-label="Läge">
          <Button type="button" size="sm" variant={period ? "ghost" : "default"} className="h-8 text-xs" onClick={() => setFilters({ mode: "day" })}>Per dag</Button>
          <Button type="button" size="sm" variant={period ? "default" : "ghost"} className="h-8 text-xs" onClick={() => setFilters({ mode: "period" })}>Hela perioden</Button>
        </div>
        <Button variant="outline" size="sm" className="h-11 gap-1.5" onClick={print} disabled={sections.length === 0}><Printer className="h-4 w-4" /> Skriv ut</Button>
      </div>

      <div className="flex flex-wrap items-stretch gap-2">
        {storeStats.map((s) => {
          const active = filters.storeId === s.storeId;
          return (
            <button key={s.storeId} type="button" onClick={() => setFilters({ storeId: active ? null : s.storeId })} aria-pressed={active}
              className={`min-w-0 rounded-md border px-2.5 py-1.5 text-left text-[12px] shadow-sm transition-colors ${active ? "border-primary bg-primary/10" : "border-grid-line bg-card hover:bg-muted/60"}`}>
              <span className="block break-words font-semibold text-foreground" data-no-translate>{storeName(s.storeId)}</span>
              <span className="flex flex-wrap gap-x-2 text-muted-foreground">
                <span>Öppna <b className="font-mono tabular-nums text-foreground">{s.open}</b></span>
                <span>Nya i dag <b className="font-mono tabular-nums text-foreground">{s.newToday}</b></span>
                <span>Nya i går <b className="font-mono tabular-nums text-foreground">{s.newYesterday}</b></span>
                {s.latestAt && <span>Senast inkommen <span className="font-mono tabular-nums text-foreground">{fmtCreated(s.latestAt, data?.today ?? "")}</span></span>}
              </span>
            </button>
          );
        })}
        <span className="ml-auto self-center"><LiveStatus connected={connected} fetchedAt={fetchedAt} /></span>
      </div>

      {period && <p className="text-xs text-muted-foreground">Butikens order räknas från i dag till och med periodens sista dag. Varor utan produktkoppling kan inte stämmas av. Butikens order som inte är skickad räknas inte.</p>}

      {error ? (
        <EmptyState title="Kundbeställningarna kunde inte hämtas" description={error.message} actionLabel="Försök igen" onAction={() => refetch()} />
      ) : isLoading ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Hämtar kundbeställningar</p>
      ) : sections.length === 0 ? (
        <EmptyState icon={<ShoppingBag className="h-4 w-4" />} title="Inga kundbeställningar att visa" description="Det finns inga öppna kundbeställningar i butikerna för det här urvalet. Nya beställningar visas här direkt när butiken sparar dem." />
      ) : sections.map((s, i) => {
        const open = period || isOpen(s.key, i);
        return (
          <div key={s.key} className="overflow-hidden rounded-md border border-grid-line bg-card shadow-sm">
            <button type="button" disabled={period} onClick={() => setToggledSections((l) => toggle(l, s.key))} aria-expanded={open}
              className="flex w-full flex-wrap items-center gap-x-3 gap-y-0.5 border-b-2 border-primary bg-primary/10 px-3 py-2 text-left">
              {!period && <ChevronRight className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-90" : ""}`} />}
              <span className="min-w-0 break-words text-[12px] font-bold uppercase tracking-wide text-foreground">{period ? s.title : <span data-no-translate>{s.title}</span>}</span>
              <span className="ml-auto font-mono text-[11px] tabular-nums text-muted-foreground">{s.orderCount} beställningar</span>
              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{s.items.length} varor</span>
            </button>
            {open && <>
              {header}
              {groupOrderRows(s.items).map((g) => (
                <div key={g.category}>
                  <div className="flex items-center justify-between gap-2 border-b border-grid-line bg-muted/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <span className="min-w-0 break-words">{g.category}</span><span className="font-mono normal-case tabular-nums">{g.lines.length}</span>
                  </div>
                  {g.lines.map((it) => itemRow(s.key, it))}
                </div>
              ))}
            </>}
          </div>
        );
      })}
    </div>
  );
}
