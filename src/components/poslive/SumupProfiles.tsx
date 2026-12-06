import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSumupHealth, type SumupMerchant } from "@/hooks/useSumupHealth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Plus, Pencil, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { SumupRobotTokens } from "./SumupRobotTokens";
import { SumupCashiers } from "./SumupCashiers";

type Store = { id: string; name: string; legal_entity_id: string | null; currency: string | null; weather_timezone: string | null };
type Draft = Pick<SumupMerchant, "merchant_code" | "label" | "store_id" | "api_key_env" | "external_payment_means" | "sales_sync_from" | "test_mode" | "active">;

function ProfileEditor({ initial, stores, onClose }: { initial: Draft; stores: Store[]; onClose: () => void }) {
  const [draft, setDraft] = useState(initial);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const store = stores.find(s => s.id === draft.store_id);
  const change = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft(d => ({ ...d, [key]: value }));
  const save = async (confirmed = false) => {
    setBusy(true);
    try {
      const { error } = await supabase.rpc("sumup_save_merchant", { _row: { ...draft, sales_sync_from: new Date(draft.sales_sync_from).toISOString() }, _confirm_nimpos: confirmed });
      if (error?.message.includes("nimpos_confirmation_required")) { setConfirm(true); return; }
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["sumup-health"] });
      toast.success("SumUp-profil sparad"); onClose();
    } catch (e: unknown) { toast.error(e instanceof Error ? e.message : String((e as { message?: string }).message ?? e)); }
    finally { setBusy(false); }
  };
  return <>
    <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>SumUp-profil</DialogTitle></DialogHeader>
        <form className="grid min-w-0 gap-4" onSubmit={e => { e.preventDefault(); void save(); }}>
          <div><Label htmlFor="sumup-code">Profilkod</Label><Input id="sumup-code" required pattern="[A-Z0-9]{1,64}" readOnly={!!initial.merchant_code} value={draft.merchant_code} onChange={e => { const code=e.target.value.toUpperCase(); setDraft(d=>({...d,merchant_code:code,api_key_env:`SUMUP_API_KEY_${code}`})); }} /></div>
          <div><Label htmlFor="sumup-label">Namn</Label><Input id="sumup-label" value={draft.label ?? ""} onChange={e => change("label",e.target.value)} /></div>
          <div><Label htmlFor="sumup-store">Butik</Label><Select value={draft.store_id} onValueChange={v=>change("store_id",v)}><SelectTrigger id="sumup-store"><SelectValue placeholder="Välj butik" /></SelectTrigger><SelectContent>{stores.map(s=><SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select></div>
          {store && <p className="break-words text-sm text-muted-foreground">{store.legal_entity_id} · {store.currency ?? "SEK"} · {store.weather_timezone ?? "Europe/Stockholm"}</p>}
          <div><Label htmlFor="sumup-secret">Nyckelnamn i Cloud</Label><Input id="sumup-secret" required pattern="[A-Za-z_][A-Za-z0-9_]{0,255}" className="font-mono" value={draft.api_key_env} onChange={e=>change("api_key_env",e.target.value)} /></div>
          <div><Label htmlFor="sumup-external">Extern betalning</Label><Select value={draft.external_payment_means} onValueChange={v=>change("external_payment_means",v)}><SelectTrigger id="sumup-external"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="swish">Swish</SelectItem><SelectItem value="external">Extern</SelectItem><SelectItem value="other">Övrigt</SelectItem></SelectContent></Select></div>
          <div><Label htmlFor="sumup-start">Försäljning från (UTC)</Label><Input id="sumup-start" type="datetime-local" required value={draft.sales_sync_from ? new Date(draft.sales_sync_from).toISOString().slice(0,16) : ""} onChange={e=>change("sales_sync_from",e.target.value ? `${e.target.value}:00Z` : "")} /></div>
          <div className="flex items-center justify-between"><Label htmlFor="sumup-test">Testläge</Label><Switch id="sumup-test" checked={draft.test_mode} onCheckedChange={v=>change("test_mode",v)} /></div>
          <div className="flex items-center justify-between"><Label htmlFor="sumup-active">Aktiv</Label><Switch id="sumup-active" checked={draft.active} onCheckedChange={v=>change("active",v)} /></div>
          <Button type="submit" disabled={busy || !store || !draft.merchant_code || !draft.sales_sync_from}>Spara</Button>
        </form>
      </DialogContent>
    </Dialog>
    <AlertDialog open={confirm} onOpenChange={setConfirm}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Nimpos stängs av för butiken</AlertDialogTitle><AlertDialogDescription>SumUp blir aktiv kassakälla för {store?.name}. Nimpos-kopplingen sparas men avaktiveras; inget raderas.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Avbryt</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={()=>void save(true)}>Aktivera SumUp</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </>;
}

export function SumupProfiles() {
  const { data } = useSumupHealth();
  const [draft,setDraft]=useState<Draft | null>(null);
  const [results,setResults]=useState<Record<string,string>>({});
  const [testing,setTesting]=useState<string | null>(null);
  const qc=useQueryClient();
  const admin=useQuery({ queryKey:["sumup-profile-admin"], queryFn:async()=>{
    const { data }=await supabase.auth.getUser(); if(!data.user) return false;
    const [a,p]=await Promise.all([supabase.rpc("has_role",{_user_id:data.user.id,_role:"admin"}),supabase.rpc("is_platform_admin",{_user_id:data.user.id})]);
    return a.data===true || p.data===true;
  }});
  const stores=useQuery({ queryKey:["sumup-profile-stores"], enabled:admin.data===true, queryFn:async()=>{
    const {data,error}=await supabase.from("stores").select("id,name,legal_entity_id,currency,weather_timezone").eq("pos_enabled",true).order("name"); if(error) throw error; return data as Store[];
  }});
  const probe=async(code:string)=>{
    setTesting(code);
    try {
      const {data,error}=await supabase.functions.invoke("sumup-poll",{body:{action:"probe",merchant_code:code}}); if(error) throw error;
      setResults(r=>({...r,[code]:data.error ? `${data.error} · HTTP ${data.http_status ?? "—"}` : `HTTP ${data.http_status} · Profil ${data.merchant_code ?? "okänd"}${data.warning ? ` · ${data.warning}` : ""}`}));
      await qc.invalidateQueries({queryKey:["sumup-health"]});
    } catch(e: unknown) {setResults(r=>({...r,[code]:e instanceof Error ? e.message : "Testet misslyckades"}));}
    finally {setTesting(null);}
  };
  if(!admin.data) return null;
  return <section className="min-w-0 space-y-3 border-y py-4" aria-label="SumUp-profiler">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">SumUp-profiler</h2><Button variant="outline" size="sm" onClick={()=>setDraft({merchant_code:"",label:"",store_id:"",api_key_env:"SUMUP_API_KEY_",external_payment_means:"swish",sales_sync_from:new Date().toISOString(),test_mode:true,active:false})}><Plus className="mr-2 h-4 w-4" />Ny profil</Button></div>
    {(data?.merchants ?? []).map(m=><div key={m.merchant_code} className="min-w-0 space-y-2 border-b py-3">
      <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h3 className="font-medium">{m.stores?.name ?? m.label ?? m.merchant_code}</h3><p className="break-words text-sm">{m.label}</p></div><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={()=>setDraft(m)}><Pencil className="mr-2 h-4 w-4" />Redigera</Button><Button size="sm" variant="outline" disabled={testing!==null} onClick={()=>void probe(m.merchant_code)}><KeyRound className="mr-2 h-4 w-4" />Testa nyckel</Button></div></div>
      <p className="break-all font-mono text-xs tabular-nums">{m.merchant_code} · {m.legal_entity_id} · {m.currency} · {m.timezone} · {m.api_key_env}</p>
      <p className="text-sm">{m.active ? "Aktiv" : "Inaktiv"} · {m.test_mode ? "Testläge" : "Skarp drift"} · Extern: {m.external_payment_means} · Från {new Date(m.sales_sync_from).toLocaleString("sv-SE")}</p>
      <div className="flex items-center justify-between gap-2"><Label htmlFor={`robot-${m.merchant_code}`}>Robot för katalogimport</Label><Switch id={`robot-${m.merchant_code}`} checked={!!m.catalog_robot_enabled} onCheckedChange={async v=>{const {error}=await supabase.rpc("sumup_set_catalog_robot",{_merchant_code:m.merchant_code,_enabled:v}); if(error) toast.error(error.message); await qc.invalidateQueries({queryKey:["sumup-health"]});}} /></div>
      {results[m.merchant_code] && <p role="status" className="break-words text-sm text-warning">{results[m.merchant_code]}</p>}
      <SumupCashiers merchantCode={m.merchant_code} storeId={m.store_id} legalEntityId={m.legal_entity_id} timezone={m.timezone} />
    </div>)}
    <SumupRobotTokens merchants={data?.merchants ?? []} />
    {draft && <ProfileEditor initial={draft} stores={stores.data ?? []} onClose={()=>setDraft(null)} />}
  </section>;
}