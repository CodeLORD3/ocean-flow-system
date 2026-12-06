import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useSumupPayouts, useSumupS3 } from '@/hooks/useSumupS3';
const money = (n: number, currency: string) => `${(n / 100).toLocaleString('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\u00a0/g, ' ')} ${currency}`;
export function SumupS3Details({ merchantCode }: { merchantCode: string }) {
  const query = useSumupS3(); const row = query.data?.find(r => r.merchant_code === merchantCode);
  if (query.error) return <p role="alert" className="text-destructive">Kunde inte läsa returer och prisavvikelser.</p>;
  if (!row) return null;
  return <div className="min-w-0 space-y-2 border-t border-border pt-2" aria-label={`Returer och prisavvikelser ${merchantCode}`}>
    <p className="break-words font-mono tabular-nums">{row.has_price_list ? `Prisavvikelser i dag: ${row.price_count} rader, ${money(row.price_minor, row.currency)}` : 'Ingen prislista'}</p>
    <details><summary className="cursor-pointer">Chargebacks ({row.chargebacks.length})</summary><div className="divide-y divide-border">{row.chargebacks.map(t => <p key={t.id} className="flex flex-wrap justify-between gap-2 py-2 font-mono tabular-nums"><span>{new Date(t.occurred_at).toLocaleString('sv-SE')} · {t.external_receipt_no ?? 'Utan kvittonummer'}</span><span>{money(Math.abs(t.total_ore), row.currency)}</span></p>)}</div></details>
    <details><summary className="cursor-pointer">Okopplade returer ({row.refunds.length})</summary><div className="divide-y divide-border">{row.refunds.map(t => <p key={t.id} className="flex flex-wrap justify-between gap-2 py-2 font-mono tabular-nums"><span>{new Date(t.occurred_at).toLocaleString('sv-SE')} · {t.external_receipt_no ?? 'Utan kvittonummer'}</span><span>{money(t.total_ore, row.currency)}</span></p>)}</div></details>
  </div>;
}
export function SumupPayoutCard() {
  const profiles = useSumupS3(); const payouts = useSumupPayouts();
  return <Card aria-label="Utbetalningar SumUp"><CardHeader><CardTitle className="font-heading text-sm">Utbetalningar SumUp</CardTitle></CardHeader><CardContent className="min-w-0 space-y-4 text-xs">
    {(profiles.error || payouts.error) && <p role="alert" className="text-destructive">Kunde inte läsa utbetalningar.</p>}
    {profiles.data?.map(m => <section key={m.merchant_code} className="min-w-0 space-y-2" aria-label={`Utbetalningar ${m.merchant_code}`}><h3 className="break-words font-medium">{m.label} · {m.merchant_code}</h3>
      <div className="max-h-72 overflow-y-auto">{payouts.data?.filter(p => p.merchant_code === m.merchant_code).map(p => <div key={p.payout_id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-b border-border py-2 font-mono tabular-nums"><span>{new Date(`${p.payout_date}T12:00:00`).toLocaleDateString('sv-SE')}</span><span>{money(p.amount_minor, p.currency)}</span><span>Avgift {money(p.fee_minor, p.currency)}</span><span>{p.transaction_count == null ? 'Antal ej angivet' : `${p.transaction_count} transaktioner`}</span><span>{p.status}</span></div>)}</div>
      {!payouts.isLoading && !payouts.data?.some(p => p.merchant_code === m.merchant_code) && <p className="text-muted-foreground">Inga hämtade utbetalningar de senaste 14 dagarna.</p>}
    </section>)}
  </CardContent></Card>;
}