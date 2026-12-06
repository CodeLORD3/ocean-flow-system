import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { SumupMerchant } from "@/hooks/useSumupHealth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Copy, Plus } from "lucide-react";
import { toast } from "sonner";

const when = (v: string | null) => v ? new Date(v).toLocaleString("sv-SE", { timeZone: "Europe/Stockholm" }) : "—";

/** Robotnycklar: klartext visas bara en gång direkt efter att servern skapat nyckeln. */
export function SumupRobotTokens({ merchants }: { merchants: SumupMerchant[] }) {
  const qc = useQueryClient();
  const [label, setLabel] = useState("");
  const [profile, setProfile] = useState("alla");
  const [plain, setPlain] = useState<string | null>(null);
  const tokens = useQuery({ queryKey: ["sumup-robot-tokens"], queryFn: async () => {
    const { data, error } = await supabase.from("sumup_robot_tokens").select("id,label,merchant_code,created_at,last_used_at,revoked_at").order("created_at", { ascending: false });
    if (error) throw error; return data;
  }});
  const call = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const { data, error } = await supabase.functions.invoke("sumup-robot-admin", { body });
      if (error) throw error; if (data?.error) throw new Error(typeof data.error === "string" ? data.error : "Ogiltig begäran");
      return data as { token?: string; revoked?: boolean };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sumup-robot-tokens"] }),
    onError: (e: Error) => toast.error(e.message),
  });
  const create = async () => {
    const res = await call.mutateAsync({ action: "create", label, merchant_code: profile === "alla" ? null : profile });
    if (res.token) { setPlain(res.token); setLabel(""); }
  };
  return <div className="min-w-0 space-y-3 pt-2">
    <h3 className="font-medium">Robotnycklar</h3>
    <form className="flex min-w-0 flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); void create(); }}>
      <div className="min-w-0 flex-1"><Label htmlFor="robot-label">Namn</Label><Input id="robot-label" required maxLength={120} value={label} onChange={e => setLabel(e.target.value)} /></div>
      <div className="min-w-0 flex-1"><Label htmlFor="robot-profile">Profil</Label><Select value={profile} onValueChange={setProfile}><SelectTrigger id="robot-profile"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="alla">Alla profiler</SelectItem>{merchants.map(m => <SelectItem key={m.merchant_code} value={m.merchant_code}>{m.stores?.name ?? m.label ?? m.merchant_code} · {m.merchant_code}</SelectItem>)}</SelectContent></Select></div>
      <Button type="submit" size="sm" disabled={call.isPending || !label.trim()}><Plus className="mr-2 h-4 w-4" />Skapa nyckel</Button>
    </form>
    {(tokens.data ?? []).map(t => <div key={t.id} className="flex min-w-0 flex-wrap items-start justify-between gap-2 border-b py-2 text-sm">
      <div className="min-w-0"><p className="break-words font-medium">{t.label}{t.revoked_at && <span className="text-muted-foreground"> · Återkallad {when(t.revoked_at)}</span>}</p>
        <p className="break-words text-xs text-muted-foreground">{t.merchant_code ?? "Alla profiler"} · Skapad {when(t.created_at)} · Senast använd {when(t.last_used_at)}</p></div>
      {!t.revoked_at && <Button size="sm" variant="outline" disabled={call.isPending} onClick={() => void call.mutateAsync({ action: "revoke", id: t.id }).then(() => toast.success("Nyckeln är återkallad"))}>Återkalla</Button>}
    </div>)}
    {tokens.data?.length === 0 && <p className="text-sm text-muted-foreground">Inga robotnycklar ännu.</p>}
    <Dialog open={!!plain} onOpenChange={open => { if (!open) setPlain(null); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>Ny robotnyckel</DialogTitle><DialogDescription>Kopiera nyckeln nu. Den visas bara den här gången och kan inte hämtas igen.</DialogDescription></DialogHeader>
        <p className="break-all rounded border bg-muted p-2 font-mono text-sm">{plain}</p>
        <Button onClick={() => { if (plain) void navigator.clipboard.writeText(plain).then(() => toast.success("Kopierad")); }}><Copy className="mr-2 h-4 w-4" />Kopiera</Button>
      </DialogContent>
    </Dialog>
  </div>;
}
