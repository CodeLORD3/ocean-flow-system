import { useMemo } from "react";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useActiveUser } from "@/contexts/ActiveUserContext";
import { useLiveCustomerOrderTotals } from "@/hooks/useLiveCustomerOrderTotals";
import { filterEntries, totalsByItem, type KindKey } from "@/lib/customerOrderTotals";
import { compareOrderRows } from "@/lib/orderLineGrouping";
import { fmtQty } from "@/lib/productionDone";
import { readCollapsed, useLiveCoState } from "@/components/orders/liveCustomerOrdersState";

const num = "text-right font-mono tabular-nums";
const cols = "grid grid-cols-[minmax(0,1fr)_3.5rem_3.5rem_4rem] items-start gap-x-2";

/** Kompakt kort: kundbeställningar i butikerna de kommande 7 dagarna, för produktionen eller inköparen. */
export function LiveCustomerOrdersCard({ kind, onOpen }: { kind: Exclude<KindKey, "all">; onOpen: () => void }) {
  const { data, isLoading, error } = useLiveCustomerOrderTotals();
  const { activeUser } = useActiveUser();
  const userId = activeUser?.id ?? "okand";
  useLiveCoState((s) => s.version);
  const setCollapsed = useLiveCoState((s) => s.setCollapsed);
  const setFilters = useLiveCoState((s) => s.setFilters);
  const collapsed = readCollapsed(userId, kind);
  const items = useMemo(() => (data ? totalsByItem(filterEntries(data.entries, data.today, { period: "7d", kind })).sort(compareOrderRows) : []), [data, kind]);
  const openTab = () => { setFilters({ period: "7d", kind, mode: "period", storeId: null, onlyNew: false, search: "" }); onOpen(); };

  return (
    <div className="mb-3 overflow-hidden rounded-md border border-grid-line bg-card shadow-sm">
      <button type="button" onClick={() => setCollapsed(userId, kind, !collapsed)} aria-expanded={!collapsed} className="flex w-full flex-wrap items-center gap-2 px-3 py-2 text-left">
        <ChevronRight className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${collapsed ? "" : "rotate-90"}`} />
        <span className="min-w-0 break-words text-[12px] font-bold uppercase tracking-wide">Kundbeställningar i butikerna, kommande 7 dagar</span>
        <span className="ml-auto font-mono text-[11px] tabular-nums text-muted-foreground">{items.length} varor</span>
      </button>
      {!collapsed && (
        <div className="border-t border-grid-line">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-xs text-muted-foreground">
            <span className="min-w-0 break-words">En del kan redan ingå i butikens order. Se läget Hela perioden.</span>
            <Button type="button" variant="link" size="sm" className="h-auto p-0 text-xs" onClick={openTab}>Öppna i fliken Kundbeställningar</Button>
          </div>
          {error ? <p className="px-3 py-3 text-sm text-destructive">Kundbeställningarna kunde inte hämtas.</p>
            : isLoading ? <p className="px-3 py-3 text-sm text-muted-foreground">Hämtar kundbeställningar</p>
            : items.length === 0 ? <p className="px-3 py-3 text-sm text-muted-foreground">Inga kundbeställningar de kommande 7 dagarna.</p>
            : <>
              <div className={`${cols} border-y border-grid-line bg-muted px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground`}>
                <span>Vara</span><span className="text-right">Totalt</span><span className="text-right">Kvar</span><span className="text-right">Nytt</span>
              </div>
              <div className="max-h-72 divide-y divide-grid-line overflow-y-auto">
                {items.map((it) => {
                  const fresh = it.newToday + it.newYesterday;
                  return (
                    <div key={it.key} className={`${cols} px-3 py-1.5 text-sm`}>
                      <span className="min-w-0 break-words"><span data-no-translate>{it.name}</span> <span className="text-[11px] text-muted-foreground" data-no-translate>{it.unit}</span>{it.unlinked && <span className="ml-1.5 rounded-sm bg-muted px-1 text-[10px] font-semibold uppercase text-muted-foreground">Ej kopplad</span>}</span>
                      <span className={`${num} font-semibold`}>{fmtQty(it.total)}</span>
                      <span className={num}>{fmtQty(it.remaining)}</span>
                      <span className={`${num} ${fresh > 0.005 ? "font-semibold text-row-warn-text" : "text-muted-foreground"}`}>{fresh > 0.005 ? fmtQty(fresh) : ""}</span>
                    </div>
                  );
                })}
              </div>
            </>}
        </div>
      )}
    </div>
  );
}
