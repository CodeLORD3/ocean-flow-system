import { useState } from 'react';
import { Save, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useSumupCashiers } from '@/hooks/useSumupSellers';
import type { Database } from '@/integrations/supabase/types';
import { toast } from 'sonner';

type Cashier = Database['public']['Tables']['sumup_cashiers']['Row'];
function CashierEditor({ cashier, people, timezone, refresh }: { cashier: Cashier; people: { id: string; first_name: string; last_name: string }[]; timezone: string; refresh: () => Promise<void> }) {
  const [choice, setChoice] = useState(cashier.shared ? 'shared' : cashier.staff_id ?? 'none');
  const [label, setLabel] = useState(cashier.label ?? '');
  const [busy, setBusy] = useState(false);
  const savedChoice = cashier.shared ? 'shared' : cashier.staff_id ?? 'none';
  const changed = choice !== savedChoice || label !== (cashier.label ?? '');
  const action = async (backfill: boolean) => {
    setBusy(true);
    try {
      if (backfill) {
        const { data, error } = await supabase.rpc('sumup_cashier_backfill', { _merchant_code: cashier.merchant_code, _user_id: cashier.user_id });
        if (error) throw error;
        toast.success(`${data} köp kopplade bakåt`);
      } else {
        const { data, error } = await supabase.rpc('sumup_cashier_set', { _merchant_code: cashier.merchant_code, _user_id: cashier.user_id, _staff_id: ['none', 'shared'].includes(choice) ? null : choice, _shared: choice === 'shared', _label: label });
        if (error) throw error;
        const cleared = (data as { cleared?: number } | null)?.cleared ?? 0;
        toast.success(`Kassör sparad${cleared ? ` · ${cleared} tidigare personkopplingar borttagna` : ''}`);
      }
      await refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : (error as { message?: string }).message ?? 'Kunde inte spara kassören'); }
    finally { setBusy(false); }
  };
  return <div className="min-w-0 space-y-2 border-b border-border py-3" aria-label={`Kassör ${cashier.user_id.slice(0, 8)}`}>
    <div className="flex flex-wrap justify-between gap-2 text-sm"><span className="break-words font-medium">{cashier.label ?? cashier.user_id.slice(0, 8)}</span><span className="font-mono tabular-nums">{cashier.sale_count} köp</span></div>
    <p className="break-words text-xs text-muted-foreground">Senast sedd {new Date(cashier.last_seen_at).toLocaleString('sv-SE', { timeZone: timezone })}</p>
    <div className="grid min-w-0 gap-2 sm:grid-cols-2">
      <Input aria-label={`Namn kassör ${cashier.user_id.slice(0, 8)}`} maxLength={255} value={label} placeholder="Namn i SumUp" onChange={e => setLabel(e.target.value)} disabled={busy} />
      <Select value={choice} onValueChange={setChoice} disabled={busy}><SelectTrigger className="h-auto min-h-10 [&>span]:whitespace-normal [&>span]:break-words" aria-label={`Person kassör ${cashier.user_id.slice(0, 8)}`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Okopplad kassör</SelectItem><SelectItem value="shared">Delad kassa, ingen person</SelectItem>{people.map(s => <SelectItem key={s.id} value={s.id}>{s.first_name} {s.last_name}</SelectItem>)}</SelectContent></Select>
    </div>
    <div className="flex flex-wrap gap-2"><Button size="sm" disabled={busy || !changed} onClick={() => void action(false)}><Save className="mr-2 h-4 w-4" />Spara</Button><Button size="sm" variant="outline" disabled={busy || changed || !cashier.staff_id || cashier.shared} onClick={() => void action(true)}><Link2 className="mr-2 h-4 w-4" />Koppla bakåt</Button></div>
  </div>;
}
export function SumupCashiers({ merchantCode, storeId, legalEntityId, timezone }: { merchantCode: string; storeId: string; legalEntityId: string; timezone: string }) {
  const { cashiers, people, refresh } = useSumupCashiers(merchantCode, storeId, legalEntityId);
  return <section className="min-w-0 border-t border-border pt-3" aria-label={`Kassörer ${merchantCode}`}>
    <h4 className="font-semibold">Kassörer</h4>
    {(cashiers.error || people.error) && <p role="alert" className="text-sm text-destructive">Kunde inte hämta kassörer eller personer.</p>}
    {cashiers.isLoading && <p className="text-sm text-muted-foreground">Hämtar kassörer…</p>}
    {!cashiers.isLoading && !cashiers.data?.length && !cashiers.error && <p className="py-2 text-sm text-muted-foreground">Inga kassörer registrerade.</p>}
    {cashiers.data?.map(c => <CashierEditor key={`${c.user_id}:${c.staff_id}:${c.shared}:${c.label}`} cashier={c} people={people.data ?? []} timezone={timezone} refresh={refresh} />)}
  </section>;
}