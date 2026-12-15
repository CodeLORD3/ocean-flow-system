import { useQuery } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { Printer } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { displayOrderWeek } from "@/lib/orderWeek";
import { JUL_ORDER_STATUSES, julFromDate, selectJulOrders, type JulOrder } from "@/lib/julOrders";
import { readDeviceFormat } from "@/pages/Etiketter";
import { readTemporaryLotsToComplete } from "@/lib/temporaryLots";

export default function Jul() {
  const location = useLocation();
  const from = julFromDate();
  const device = readDeviceFormat();
  const { data: orders = [], isLoading, error } = useQuery({
    queryKey: ["jul-orders", from],
    enabled: location.pathname === "/jul",
    queryFn: async () => {
      // Same normal client and company-scoped RLS as useShopOrders, no per-row access calls.
      const all: JulOrder[] = [];
      const pageSize = 100;
      for (let offset = 0; ; offset += pageSize) {
        const { data, error } = await supabase.from("shop_orders")
          .select("id, status, order_week, desired_delivery_date, stores(name), shop_order_lines(count)")
          .in("status", JUL_ORDER_STATUSES)
          .gte("desired_delivery_date", from)
          .order("desired_delivery_date", { ascending: true })
          .order("id", { ascending: true })
          .range(offset, offset + pageSize - 1);
        if (error) throw error;
        all.push(...(data ?? []));
        if (!data || data.length < pageSize) break;
      }
      return selectJulOrders(all, from);
    },
  });

  const temporary = useQuery({ queryKey: ["jul-tillfalliga-partier"], enabled: location.pathname === "/jul", queryFn: readTemporaryLotsToComplete });

  return <div className="space-y-6 min-w-0">
    <header>
      <h1 className="text-3xl font-semibold">Jul</h1>
      <p className="text-muted-foreground">Etiketter för hela ordern</p>
    </header>
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-y py-3 text-sm">
      <p className="min-w-0">Skrivare på den här datorn: {device === "brother-ql800-62x100"
        ? "Brother QL-800, 62 mm rulle" : "Zebra ZD421 (gemensam inställning)"}</p>
      <Button asChild variant="link" size="sm" className="px-0"><Link to="/etiketter">Byt skrivare</Link></Button>
    </div>
    {isLoading && <p role="status" className="text-muted-foreground">Laddar ordrar …</p>}
    {error && <p role="alert" className="text-destructive">Kunde inte läsa ordrar: {error.message}</p>}
    {!isLoading && !error && orders.length === 0 && <p className="text-muted-foreground">Inga öppna ordrar.</p>}
    {!error && <ul className="divide-y">
      {orders.map(order => <li key={order.id} className="flex flex-wrap items-center gap-3 py-3">
        <div className="flex-1 min-w-0 basis-48">
          <p className="font-semibold break-words">{order.stores?.name ?? "Okänd butik"}</p>
          <p className="text-sm text-muted-foreground">Order <span className="font-mono tabular-nums">{displayOrderWeek(order)}</span></p>
        </div>
        <div className="text-sm">
          <p>Leverans <span className="font-mono tabular-nums">{order.desired_delivery_date}</span></p>
          <p className="text-muted-foreground"><span className="font-mono tabular-nums">{order.shop_order_lines[0]?.count ?? 0}</span> rader</p>
        </div>
        <span className={`border-l-4 pl-2 text-sm ${order.status === "Packad" ? "border-success text-success" : order.status === "Pågående" ? "border-warning text-warning" : "border-primary text-primary"}`}>{order.status}</span>
        <Button asChild variant="outline" size="sm"><Link to={`/etiketter?order=${encodeURIComponent(order.id)}`}><Printer className="h-4 w-4 mr-2" />Skriv ut etiketter</Link></Button>
      </li>)}
    </ul>}
    <section className="space-y-2">
      <h2 className="text-xl font-semibold">Tillfälliga partier att komplettera</h2>
      {temporary.isLoading && <p role="status" className="text-muted-foreground">Laddar partier …</p>}
      {temporary.error && <p role="alert" className="text-destructive">Kunde inte läsa partier: {temporary.error.message}</p>}
      {temporary.data && temporary.data.length === 0 && <p className="text-muted-foreground">Inga.</p>}
      {temporary.data && temporary.data.length > 0 && <ul className="divide-y">
        {temporary.data.map(lot => <li key={lot.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-sm">
          <Link to={`/lot/${lot.id}`} className="font-mono tabular-nums text-primary underline break-all">{lot.lot_number}</Link>
          <span className="min-w-0 flex-1 basis-40 break-words">{lot.products?.name ?? lot.commercial_name ?? "Okänd produkt"}</span>
          <span className="text-muted-foreground">Skapat <span className="font-mono tabular-nums">{new Date(lot.created_at).toLocaleString("sv-SE", { timeZone: "Europe/Stockholm", dateStyle: "short", timeStyle: "short" })}</span></span>
        </li>)}
      </ul>}
    </section>
  </div>;
}