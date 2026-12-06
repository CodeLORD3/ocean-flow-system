import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useSellerAccess, useSellerProfiles, useSellerReport } from '@/hooks/useSumupSellers';
import { SELLER_COLUMNS, sellerCsv, sellerWeek, totalSellerRows, type SellerTotals } from '@/lib/sumupSellers';
import { downloadCsv } from '@/lib/sumupCatalog';

const number = (n: number, digits = 0) => n.toLocaleString('sv-SE', { minimumFractionDigits: digits, maximumFractionDigits: digits }).replace(/\u00a0/g, ' ');
function SellerNumbers({ row, currency }: { row: SellerTotals; currency: string }) {
  return <dl className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-3 text-xs sm:grid-cols-3 lg:grid-cols-6">{SELLER_COLUMNS.map(([label, key]) => <div key={key} className="min-w-0"><dt className="text-muted-foreground">{label}</dt><dd className="break-words font-mono text-sm tabular-nums">{key.endsWith('_minor') ? `${number((row[key] ?? 0) / 100, 2)} ${currency}` : key.endsWith('_pct') ? `${number(row[key] ?? 0, 2)} %` : number(row[key] ?? 0)}</dd></div>)}</dl>;
}
export function SumupSellers() {
  const access = useSellerAccess();
  const allowed = !!(access.data?.all || access.data?.own);
  const profiles = useSellerProfiles(allowed);
  const params = new URLSearchParams(window.location.search);
  const [code, setCode] = useState(params.get('profil') ?? '');
  const profile = profiles.data?.find(m => m.merchant_code === code) ?? profiles.data?.find(m => m.merchant_code === 'MCNGCU6L') ?? profiles.data?.[0];
  const week = sellerWeek(new Date(), profile?.timezone);
  const [from, setFrom] = useState(params.get('fran') ?? '');
  const [to, setTo] = useState(params.get('till') ?? '');
  const first = from || week.from, last = to || week.to;
  const report = useSellerReport(profile?.merchant_code, first, last, allowed);
  if (!allowed) return <p className="py-4 text-sm text-muted-foreground">{access.isLoading ? 'Kontrollerar åtkomst…' : 'Ingen säljaruppföljning tillgänglig.'}</p>;
  return <section aria-label="Säljare SumUp" className="min-w-0 space-y-4 py-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-heading text-xl font-semibold">{access.data?.all ? 'Säljare' : 'Min försäljning'}</h2><Button size="sm" variant="outline" disabled={!report.data?.rows.length} onClick={() => { if (report.data) downloadCsv(`sumup-saljare-${profile?.merchant_code}-${first}-${last}.csv`, sellerCsv(report.data)); }}><Download className="mr-2 h-4 w-4" />CSV</Button></div>
    <div className="grid min-w-0 gap-3 sm:grid-cols-3"><label className="min-w-0 text-xs">Butik<Select value={profile?.merchant_code ?? ''} onValueChange={setCode}><SelectTrigger className="mt-1 h-auto min-h-10 [&>span]:whitespace-normal [&>span]:break-words" aria-label="Butik säljare"><SelectValue placeholder="Välj butik" /></SelectTrigger><SelectContent>{profiles.data?.map(p => <SelectItem key={p.merchant_code} value={p.merchant_code}>{p.stores?.name ?? p.label ?? p.merchant_code} · {p.currency} · {p.merchant_code}</SelectItem>)}</SelectContent></Select></label><label className="min-w-0 text-xs">Från<Input className="mt-1 min-w-0" type="date" aria-label="Säljare från" value={first} onChange={e => setFrom(e.target.value)} /></label><label className="min-w-0 text-xs">Till<Input className="mt-1 min-w-0" type="date" aria-label="Säljare till" value={last} onChange={e => setTo(e.target.value)} /></label></div>
    {first > last && <p role="alert" className="text-sm text-destructive">Slutdatum måste vara samma dag eller senare än startdatum.</p>}
    {(profiles.error || report.error) && <p role="alert" className="text-sm text-destructive">{(report.error ?? profiles.error)?.message ?? 'Kunde inte hämta uppföljningen.'}</p>}
    {report.isLoading && <p className="text-sm text-muted-foreground">Hämtar försäljning…</p>}
    {report.data?.rows.map(r => <article key={r.user_id} className="min-w-0 space-y-3 border-y border-border py-4" aria-label={`Säljare ${r.name}`}><h3 className="break-words font-semibold">{r.name}</h3><SellerNumbers row={r} currency={report.data.currency} /><details><summary className="cursor-pointer text-sm font-medium">Produkter</summary><div className="mt-3 grid min-w-0 gap-4 sm:grid-cols-2">{[['Kg', r.kg], ['Styck', r.pieces]].map(([label, value]) => <div key={String(label)} className="min-w-0"><h4 className="text-xs font-semibold">{String(label)}</h4>{(value as typeof r.kg).map(p => <div key={p.product_id} className="flex min-w-0 justify-between gap-3 border-b border-border py-2 text-xs"><span className="min-w-0 break-words">{p.name}</span><span className="shrink-0 font-mono tabular-nums">{number(p.quantity, p.unit === 'kg' ? 1 : 0)} {p.unit}</span></div>)}{!(value as typeof r.kg).length && <p className="py-2 text-xs text-muted-foreground">Inga kopplade produkter.</p>}</div>)}</div></details></article>)}
    {report.data && !report.data.rows.length && <p className="py-4 text-sm text-muted-foreground">Inga köp för perioden.</p>}
    {!!report.data?.rows.length && <footer className="space-y-3 border-t-2 border-border py-4"><h3 className="font-semibold">{report.data.all ? 'Summa butik' : 'Summa egna köp'}</h3><SellerNumbers row={totalSellerRows(report.data.rows)} currency={report.data.currency} /></footer>}
  </section>;
}