import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { LOT_HOLD_HINT } from "@/lib/lotHold";

/** Visar öppna HACCP-avvikelser som spärrar partiet, med länk till varje avvikelse. */
export default function LotHoldNotice({ lotId }: { lotId: string }) {
  const { data = [], error } = useQuery({
    queryKey: ["lot_holds", lotId],
    queryFn: async () => { const { data, error } = await supabase.rpc("haccp_lot_holds", { _lot_id: lotId }); if (error) throw error; return (data ?? []) as { id: string; title: string; created_at: string }[]; },
  });
  if (error) return <p className="text-sm text-destructive">Kunde inte kontrollera HACCP-spärr.</p>;
  if (!data.length) return null;
  return <div role="alert" className="rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-destructive space-y-1 break-words">
    <p className="font-medium">Partiet är spärrat av öppen HACCP-avvikelse och får inte säljas, plockas, flyttas eller märkas.</p>
    {data.map(d => <Link key={d.id} to={`/food-safety?avvikelse=${d.id}`} className="block underline min-h-11 py-2">Avvikelse: {d.title} ({new Date(d.created_at).toLocaleDateString("sv-SE")})</Link>)}
    <p>{LOT_HOLD_HINT}</p>
  </div>;
}
