import { useMemo } from "react";
import { Radio, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useActiveUser } from "@/contexts/ActiveUserContext";
import { useStores } from "@/hooks/useStores";
import { useLiveCustomerOrderTotals } from "@/hooks/useLiveCustomerOrderTotals";
import { newSinceSeen, orderStats } from "@/lib/customerOrderTotals";
import { fmtClock, fmtCreated, readSeen, useLiveCoState } from "@/components/orders/liveCustomerOrdersState";

/** Läget "Live" eller reservläget med hämtning varje minut. */
export function LiveStatus({ connected, fetchedAt }: { connected: boolean; fetchedAt: Date | null }) {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
      {connected
        ? <><Radio className="h-3.5 w-3.5 text-success" /><span className="font-semibold text-success">Live</span></>
        : <><RefreshCw className="h-3.5 w-3.5" /><span>Uppdateras varje minut</span></>}
      {fetchedAt && <span className="font-mono tabular-nums">{fmtClock(fetchedAt)}</span>}
    </span>
  );
}

/** Antal nya kundbeställningar i dag och i går, för flikens räknare. */
export function LiveCustomerOrdersTabCount() {
  const { data } = useLiveCustomerOrderTotals();
  const stats = useMemo(() => orderStats(data?.orders ?? []), [data]);
  const n = stats.newToday + stats.newYesterday;
  return <span className={`rounded-sm px-1 font-mono text-[10px] tabular-nums ${n > 0 ? "bg-warning text-warning-foreground" : "bg-muted text-muted-foreground"}`}>{n}</span>;
}

/** Remsa ovanför flikarna: kundbeställningarna i butikerna just nu. */
export function LiveCustomerOrdersStrip({ onOpen }: { onOpen: () => void }) {
  const { data, isLoading, error, connected, fetchedAt } = useLiveCustomerOrderTotals();
  const { data: stores = [] } = useStores();
  const { activeUser } = useActiveUser();
  const userId = activeUser?.id ?? "okand";
  useLiveCoState((s) => s.version);
  const stats = useMemo(() => orderStats(data?.orders ?? []), [data]);
  const unseen = data ? newSinceSeen(data.orders, readSeen(userId)) : 0;
  const latestStore = stores.find((s: any) => s.id === stats.latestStoreId)?.name;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-md border border-grid-line bg-card px-3 py-2 text-xs shadow-sm">
      <span className="text-[11px] font-bold uppercase tracking-wide text-foreground">Kundbeställningar i butikerna</span>
      {error ? <span className="text-destructive">Kundbeställningarna kunde inte hämtas.</span> : isLoading || !data ? <span className="text-muted-foreground">Hämtar</span> : <>
        <span className="text-muted-foreground">Öppna <span className="font-mono font-bold tabular-nums text-foreground">{stats.open}</span></span>
        <span className="text-muted-foreground">Nya i dag <span className="font-mono font-bold tabular-nums text-foreground">{stats.newToday}</span></span>
        <span className="text-muted-foreground">Nya i går <span className="font-mono font-bold tabular-nums text-foreground">{stats.newYesterday}</span></span>
        {stats.latestAt && <span className="min-w-0 break-words text-muted-foreground">Senast inkommen <span className="font-mono font-semibold tabular-nums text-foreground">{fmtCreated(stats.latestAt, data.today)}</span> <span className="text-foreground" data-no-translate>{latestStore ?? ""}</span></span>}
        <span className={`rounded-sm px-1.5 py-0.5 font-semibold ${unseen > 0 ? "bg-row-warn text-row-warn-text ring-1 ring-row-warn-edge/50" : "bg-muted text-muted-foreground"}`}>
          <span className="font-mono tabular-nums">{unseen}</span> nya sedan du tittade
        </span>
      </>}
      <span className="ml-auto flex flex-wrap items-center gap-3">
        <LiveStatus connected={connected} fetchedAt={fetchedAt} />
        <Button size="sm" variant="outline" className="h-8 text-xs" onClick={onOpen}>Visa total</Button>
      </span>
    </div>
  );
}
