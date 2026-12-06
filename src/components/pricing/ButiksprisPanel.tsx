import {useState} from 'react';
import {RefreshCw,Save,Search} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Checkbox} from '@/components/ui/checkbox';
import {Switch} from '@/components/ui/switch';
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select';
import {toast} from '@/hooks/use-toast';
import {canPublishButikspris,type ButiksprisRow} from '@/lib/butikspris';
import {useButikspris,useButiksprisAdmin,useButiksprisSettings,usePublishButikspris,useSetButiksprisTg,useSetButiksprisActive} from '@/hooks/useButikspris';
const ORSAK={ingen_kostnad:'ingen kostnad',platshallarkostnad:'platshållarkostnad (under 10 kr)'};
const STATUS={nytt:'Nytt',andring:'Ändring',oforandrat:'Oförändrat',stopp:'Stopp',saknar_kostnad:'Saknar kostnad'};
const SOURCE={day_price:'Dagspris',cost_price:'Reservpris',rek_butik:'Rek. butik'};
const number=(value:number|null)=>value==null?'—':value.toLocaleString('sv-SE',{maximumFractionDigits:2,minimumFractionDigits:2});
const message=(error:unknown)=>error instanceof Error?error.message:'Åtgärden misslyckades.';
export function ButiksprisPanel(){
 const {data:admin=false}=useButiksprisAdmin();
 const {data,isLoading,error,refetch}=useButikspris(admin);
 const {data:settings,error:settingsError}=useButiksprisSettings(admin);
 const publish=usePublishButikspris();const saveTg=useSetButiksprisTg();const setActive=useSetButiksprisActive();
 const [search,setSearch]=useState('');const [category,setCategory]=useState('all');const [source,setSource]=useState('all');const [status,setStatus]=useState('all');
 const [selected,setSelected]=useState<Set<string>>(new Set());const [confirmed,setConfirmed]=useState<Set<string>>(new Set());const [limit,setLimit]=useState(40);const [tgValues,setTgValues]=useState<Record<string,string>>({});
 const rows=data?.rows??[];const categories=[...new Set(rows.map(r=>r.kategori))].sort((a,b)=>a.localeCompare(b,'sv'));
 const filtered=rows.filter(r=>(category==='all'||r.kategori===category)&&(source==='all'||r.kalla===source)&&(status==='all'||r.status===status)&&`${r.namn} ${r.sku}`.toLowerCase().includes(search.toLowerCase()));
 const selectedRows=rows.filter(r=>selected.has(r.product_id));
 const submit=async(chosen:ButiksprisRow[])=>{
  try{if(!chosen.length)throw new Error('Inga publicerbara rader valda.');
   const request=chosen.map(r=>{if(!canPublishButikspris(r,confirmed.has(r.product_id))||r.forslag_inkl==null)throw new Error('Bekräfta varje stopp före publicering.');return {product_id:r.product_id,expected_price:r.forslag_inkl,expected_current:r.gallande,confirmed:confirmed.has(r.product_id)};});
   const result=await publish.mutateAsync(request);setSelected(new Set());setConfirmed(new Set());toast({title:'Butikspriser publicerade',description:`${result.published} prisrader sparade i ${data?.listName}.`});
  }catch(error){toast({title:'Publicering stoppad',description:message(error),variant:'destructive'});}
 };
 if(!admin)return null;
 return <section aria-label="Butikspris ur dagspris" className="min-w-0 space-y-4 border-y border-border py-6">
  <div className="flex flex-wrap justify-between gap-3"><div><h2 className="font-heading text-xl font-semibold">Butikspris ur dagspris</h2><p className="text-sm text-muted-foreground">{data?.listName} · Göteborg/Väst · {data?.date}</p></div><Button variant="ghost" size="icon" aria-label="Läs om prisförslag" onClick={()=>void refetch()}><RefreshCw className="h-4 w-4"/></Button></div>
  {(error||settingsError)&&<p role="alert" className="text-destructive">{message(error??settingsError)}</p>}{isLoading&&<p>Beräknar prisförslag…</p>}
  <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">{Object.entries(STATUS).map(([key,label])=><div key={key}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="font-mono text-xl tabular-nums">{rows.filter(r=>r.status===key).length}</dd></div>)}</dl>
  <div className="flex flex-wrap items-center gap-3"><Switch aria-label="Daglig körning 05:10" checked={settings?.active??false} disabled={setActive.isPending} onCheckedChange={async active=>{try{await setActive.mutateAsync(active);}catch(error){toast({title:'Kunde inte ändra dagskörningen',description:message(error),variant:'destructive'});}}}/><span className="font-medium">Daglig körning 05:10</span></div>
  <p className="text-xs text-muted-foreground">Publicerar automatiskt bara rader med källa dagspris (aktiva partier) utan stopp; reservprisbaserade och stoppade rader kräver alltid manuell publicering.</p>
  <details><summary className="cursor-pointer font-medium">TG per kategori</summary><div className="mt-3 divide-y divide-border">{categories.map(cat=>{const row=rows.find(r=>r.kategori===cat);const rule=settings?.rules.find(r=>r.category===cat&&r.active&&r.valid_from<=(data?.date??''));return <div key={cat} className="flex flex-wrap items-center justify-between gap-2 py-2"><div className="min-w-0 break-words text-sm">{cat}<span className="ml-2 text-xs text-muted-foreground">{rule?'Regel':'Marginalmål Väst'}</span></div><div className="flex items-center gap-2"><Input aria-label={`TG ${cat}`} type="text" inputMode="decimal" className="w-20 text-right font-mono tabular-nums" value={tgValues[cat]??String(row?.tg??'')} onChange={e=>setTgValues(v=>({...v,[cat]:e.target.value.replace(/[^0-9,.]/g,'')}))}/><span>%</span><Button variant="ghost" size="icon" aria-label={`Spara TG ${cat}`} disabled={saveTg.isPending} onClick={async()=>{try{const value=Number((tgValues[cat]??String(row?.tg)).replace(',','.'));if(!Number.isFinite(value)||value<0||value>=100)throw new Error('TG måste vara minst 0 och under 100.');await saveTg.mutateAsync({category:cat,value});toast({title:'Kategori-TG sparad'});}catch(error){toast({title:'Kunde inte spara TG',description:message(error),variant:'destructive'});}}}><Save className="h-4 w-4"/></Button></div></div>;})}</div></details>
  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4"><div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"/><Input aria-label="Sök butikspris" placeholder="Sök namn eller SKU" value={search} className="pl-9" onChange={e=>{setSearch(e.target.value);setLimit(40);}}/></div>
   <Select value={category} onValueChange={setCategory}><SelectTrigger aria-label="Kategori butikspris"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">Alla kategorier</SelectItem>{categories.map(c=><SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
   <Select value={source} onValueChange={setSource}><SelectTrigger aria-label="Källa butikspris"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">Alla källor</SelectItem>{Object.entries(SOURCE).map(([k,l])=><SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent></Select>
   <Select value={status} onValueChange={setStatus}><SelectTrigger aria-label="Status butikspris"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">Alla statusar</SelectItem>{Object.entries(STATUS).map(([k,l])=><SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent></Select>
  </div>
  <div className="flex flex-wrap gap-2"><Button disabled={publish.isPending||!selectedRows.length||selectedRows.some(r=>!canPublishButikspris(r,confirmed.has(r.product_id)))} onClick={()=>void submit(selectedRows)}>Publicera markerade ({selectedRows.length})</Button><Button variant="outline" disabled={publish.isPending||!rows.some(r=>canPublishButikspris(r))} onClick={()=>void submit(rows.filter(r=>canPublishButikspris(r)))}>Publicera alla utan stopp</Button></div>
  <div className="divide-y divide-border">{filtered.slice(0,limit).map(r=><article key={r.product_id} aria-label={`Prisförslag ${r.sku}`} className={`min-w-0 space-y-2 py-3 pl-3 border-l-4 ${r.status==='stopp'?'border-destructive':'border-transparent'}`}>
   <div className="flex flex-wrap items-start justify-between gap-2"><div className="flex min-w-0 gap-2"><Checkbox aria-label={`Markera ${r.sku}`} checked={selected.has(r.product_id)} disabled={r.status==='saknar_kostnad'||r.status==='oforandrat'||publish.isPending} onCheckedChange={checked=>setSelected(old=>{const next=new Set(old);if(checked===true)next.add(r.product_id);else next.delete(r.product_id);return next;})}/><div className="min-w-0"><div className="break-words font-medium">{r.namn}</div><div className="break-words text-xs text-muted-foreground"><span className="font-mono">{r.sku} · {r.enhet}</span> · {r.kategori}</div></div></div><span className={`text-sm ${r.status==='stopp'?'text-destructive':'text-muted-foreground'}`}>{STATUS[r.status]}{r.orsak?` · ${ORSAK[r.orsak]}`:''}</span></div>
   <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-4 lg:grid-cols-6">{[['Kostnadsbas',number(r.kostnadsbas)],['Källa',SOURCE[r.kalla]],['Aktiva partier',r.antal_partier],['TG %',number(r.tg)],['Moms %',number(r.moms)],['Pris exkl.',number(r.pris_exkl)],['Förslag inkl.',number(r.forslag_inkl)],['Gällande',number(r.gallande)],['Förändring %',number(r.forandring)],['Dagspris uppdaterat',r.day_price_updated_at?new Date(r.day_price_updated_at).toLocaleString('sv-SE',{timeZone:'Europe/Stockholm'}):'—']].map(([label,value])=><div key={label} className="min-w-0"><dt className="text-muted-foreground">{label}</dt><dd className="break-words font-mono tabular-nums">{value}</dd></div>)}</dl>
   {r.status==='stopp'&&<label className="flex items-center gap-2 text-sm text-destructive"><Checkbox aria-label={`Bekräfta stopp ${r.sku}`} checked={confirmed.has(r.product_id)} onCheckedChange={checked=>setConfirmed(old=>{const next=new Set(old);if(checked===true)next.add(r.product_id);else next.delete(r.product_id);return next;})}/>Bekräfta stopp för denna rad</label>}
  </article>)}</div>
  {!filtered.length&&!isLoading&&<p className="text-muted-foreground">Inga prisförslag i urvalet.</p>}{filtered.length>limit&&<Button variant="ghost" onClick={()=>setLimit(n=>n+40)}>Visa fler ({filtered.length-limit})</Button>}
  <div className="space-y-2 border-t border-border pt-4"><h3 className="font-medium">Senaste körningar</h3>{settings?.runs.map(run=><div key={run.id} className="break-words text-xs text-muted-foreground"><span className="font-mono tabular-nums">{new Date(run.created_at).toLocaleString('sv-SE',{timeZone:'Europe/Stockholm'})}</span> · {run.status} · <span className="font-mono">{JSON.stringify(run.response??run.request)}</span>{run.error&&<span className="text-destructive"> · {run.error}</span>}</div>)}{!settings?.runs.length&&<p className="text-xs text-muted-foreground">Ingen dagskörning ännu.</p>}</div>
 </section>;
}
