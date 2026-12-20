import { Fragment, useMemo, useState } from "react";
import { ChevronRight, Printer, RefreshCw, Search, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/EmptyState";
import { toast } from "sonner";
import { useStores } from "@/hooks/useStores";
import { useWholesaleCustomerOrders } from "@/hooks/useWholesaleCustomerOrders";
import { stockholmDay } from "@/lib/customerOrderTotals";
import {
  SLIP_STATUS_FILTERS, addDays, filterSlipOrders, slipCreated, slipDay, slipGroups, slipHtml, slipStatusLabel,
  type SlipOrder, type SlipStatusFilter,
} from "@/lib/customerOrderPackingSlip";
import { fmtQty, printHtml } from "@/lib/productionDone";

const ALL = "__alla";

function printSlips(orders: SlipOrder[]) {
  if (!orders.length) return;
  const title = orders.length === 1 ? `Packsedel ${orders[0].storeName} ${orders[0].orderNumber}` : `Packsedlar kundbeställningar (${orders.length})`;
  printHtml(title, slipHtml(orders));
}

/** Alla butikers kundbeställningar för grossisten och produktionen, med packsedel. Endast läsning. */
export function CustomerOrderPackingTab() {
  const today = stockholmDay(new Date());
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(addDays(today, 1));
  const [storeId, setStoreId] = useState<string | null>(null);
  const [status, setStatus] = useState<SlipStatusFilter>("active");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [open, setOpen] = useState<string[]>([]);

  const { data: stores = [] } = useStores();
  const storeNames = useMemo(() => new Map<string, string>(stores.map((s: any) => [s.id, s.name])), [stores]);
  const validRange = !!from && !!to && from <= to;
  const { data = [], isLoading, isFetching, error, refetch } = useWholesaleCustomerOrders({ storeId, from, to, status }, storeNames, stores.length > 0);

  const orders = useMemo(() => filterSlipOrders(data, search), [data, search]);
  const days = useMemo(() => {
    const map = new Map<string, SlipOrder[]>();
    for (const o of orders) map.set(o.wantedDate, [...(map.get(o.wantedDate) ?? []), o]);
    return [...map.entries()];
  }, [orders]);
  const visibleIds = useMemo(() => new Set(orders.map((o) => o.id)), [orders]);
  const chosen = orders.filter((o) => selected.includes(o.id));
  const allChosen = orders.length > 0 && chosen.length === orders.length;

  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const setRange = (a: string, b: string) => { setFrom(a); setTo(b); };
  const quick = [
    { label: "I dag", a: today, b: today },
    { label: "I morgon", a: addDays(today, 1), b: addDays(today, 1) },
    { label: "I dag och i morgon", a: today, b: addDays(today, 1) },
    { label: "7 dagar", a: today, b: addDays(today, 6) },
  ];

  const print = (list: SlipOrder[]) => {
    if (!list.length) { toast.error("Välj minst en beställning att skriva ut."); return; }
    printSlips(list);
  };

  return (
    <div className="space-y-3">
      <div className="space-y-2 rounded-md border bg-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          {quick.map((qk) => (
            <Button key={qk.label} size="sm" variant={from === qk.a && to === qk.b ? "default" : "outline"} className="h-8 text-xs" onClick={() => setRange(qk.a, qk.b)}>{qk.label}</Button>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <label className="space-y-1 text-xs font-medium text-muted-foreground">Hämtdatum från
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 text-sm" />
          </label>
          <label className="space-y-1 text-xs font-medium text-muted-foreground">Hämtdatum till
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 text-sm" />
          </label>
          <div className="space-y-1 text-xs font-medium text-muted-foreground">Butik
            <Select value={storeId ?? ALL} onValueChange={(v) => setStoreId(v === ALL ? null : v)}>
              <SelectTrigger className="h-9 text-sm" aria-label="Butik"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Alla butiker</SelectItem>
                {stores.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1 text-xs font-medium text-muted-foreground">Status
            <Select value={status} onValueChange={(v) => setStatus(v as SlipStatusFilter)}>
              <SelectTrigger className="h-9 text-sm" aria-label="Status"><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(SLIP_STATUS_FILTERS) as SlipStatusFilter[]).map((k) => <SelectItem key={k} value={k}>{SLIP_STATUS_FILTERS[k].label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <label className="space-y-1 text-xs font-medium text-muted-foreground">Sök kund eller ordernummer
            <span className="relative block">
              <Search className="pointer-events-none absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} className="h-9 pl-8 text-sm" placeholder="Namn, telefon, ordernummer" />
            </span>
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-h-8 items-center gap-2 text-xs font-medium">
            <Checkbox checked={allChosen} onCheckedChange={(v) => setSelected(v ? orders.map((o) => o.id) : [])} disabled={!orders.length} />
            Markera alla
          </label>
          <Button size="sm" className="h-8 gap-1.5 text-xs" disabled={!chosen.length} onClick={() => print(chosen)}>
            <Printer className="h-3.5 w-3.5" /> Skriv ut valda packsedlar ({chosen.length})
          </Button>
          <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={() => refetch()} disabled={isFetching || !validRange}>
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} /> Uppdatera
          </Button>
          <span className="text-xs text-muted-foreground">{orders.length} beställningar, {orders.reduce((n, o) => n + o.lines.length, 0)} rader. Vid utskrift blir det en sida per beställning, och i utskriftsrutan kan du välja Spara som PDF.</span>
        </div>
      </div>

      {!validRange ? (
        <EmptyState icon={<ShoppingBag className="h-4 w-4" />} title="Välj ett giltigt datumintervall" description="Från-datum måste vara samma dag som eller före till-datum." />
      ) : error ? (
        <EmptyState icon={<ShoppingBag className="h-4 w-4" />} title="Kundbeställningarna kunde inte läsas" description={(error as Error).message} />
      ) : isLoading ? (
        <p className="p-4 text-sm text-muted-foreground">Läser kundbeställningar…</p>
      ) : !orders.length ? (
        <EmptyState icon={<ShoppingBag className="h-4 w-4" />} title="Inga kundbeställningar" description="Det finns inga kundbeställningar för det valda datumet, butiken och statusen." />
      ) : days.map(([day, list]) => (
        <section key={day} className="rounded-md border bg-card">
          <h3 className="flex flex-wrap items-baseline gap-x-2 border-b px-3 py-2 text-sm font-semibold first-letter:uppercase">
            {slipDay(day)} <span className="text-xs font-normal text-muted-foreground">{list.length} beställningar</span>
          </h3>
          <ul className="divide-y">
            {list.map((o) => {
              const isOpen = open.includes(o.id);
              return (
                <li key={o.id} className="px-3 py-2">
                  <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
                    <Checkbox className="mt-1" checked={selected.includes(o.id) && visibleIds.has(o.id)} onCheckedChange={() => setSelected((s) => toggle(s, o.id))} aria-label={`Välj ${o.orderNumber}`} />
                    <button type="button" className="flex min-w-0 flex-1 basis-56 items-start gap-1 text-left" onClick={() => setOpen((s) => toggle(s, o.id))} aria-expanded={isOpen}>
                      <ChevronRight className={`mt-0.5 h-4 w-4 shrink-0 transition-transform ${isOpen ? "rotate-90" : ""}`} />
                      <span className="min-w-0">
                        <span className="block break-words text-sm font-semibold">{o.storeName}</span>
                        <span className="block break-words text-sm">{o.customerName}{o.customerPhone ? `, ${o.customerPhone}` : ""}</span>
                        <span className="block break-words text-xs text-muted-foreground">
                          {o.wantedTime ? `kl. ${o.wantedTime}, ` : ""}{o.orderNumber}{o.webNumber ? `, webb ${o.webNumber}` : ""}, {o.lines.length} rader, beställd {slipCreated(o.createdAt)}
                        </span>
                      </span>
                    </button>
                    <span className="rounded-sm bg-muted px-1.5 py-0.5 text-xs font-medium">{slipStatusLabel(o.status)}</span>
                    <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={() => print([o])}>
                      <Printer className="h-3.5 w-3.5" /> Packsedel
                    </Button>
                  </div>
                  {isOpen && (
                    <div className="mt-2 space-y-1 pl-7 text-sm">
                      {o.note && <p className="whitespace-pre-wrap rounded-sm border-l-4 border-primary bg-muted px-2 py-1"><span className="font-semibold">Kundens anteckning: </span>{o.note}</p>}
                      {o.allergyNote && <p className="whitespace-pre-wrap rounded-sm border-l-4 border-destructive bg-muted px-2 py-1"><span className="font-semibold">Allergi: </span>{o.allergyNote}</p>}
                      {!o.lines.length && <p className="text-muted-foreground">Inga rader på beställningen.</p>}
                      {slipGroups(o).map((g) => (
                        <Fragment key={g.category}>
                          <p className="pt-1 text-xs font-semibold uppercase text-muted-foreground">{g.category} ({g.lines.length})</p>
                          {g.lines.map((l) => (
                            <div key={l.id} className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-dashed py-0.5">
                              <span className="min-w-0 flex-1 basis-40 break-words">{l.name}{l.unlinked && <span className="ml-1 text-xs text-muted-foreground">(ej kopplad)</span>}{l.note && <span className="block text-xs italic">Anteckning: {l.note}</span>}</span>
                              <span className="font-mono tabular-nums">{fmtQty(l.ordered)} {l.unit}{l.packed != null && <span className="ml-2 text-xs text-muted-foreground">packat {fmtQty(l.packed)}</span>}</span>
                            </div>
                          ))}
                        </Fragment>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
