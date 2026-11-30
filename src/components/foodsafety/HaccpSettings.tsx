import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { useStores } from "@/hooks/useStores";
import { useHaccpAction } from "@/hooks/useHaccpDay";
import type { HaccpDay } from "@/lib/haccp";
export default function HaccpSettings({ day }: { day: HaccpDay }) {
  const [required, setRequired] = useState(day.settings.required);
  const [from, setFrom] = useState(day.settings.from ?? "");
  const [covers, setCovers] = useState(day.settings.covers);
  const { data: stores = [] } = useStores();
  const action = useHaccpAction();
  return <section className="space-y-4 border-t border-border pt-6">
    <h2 className="font-heading text-lg">HACCP-inställningar</h2>
    <div className="flex items-center justify-between gap-4"><Label htmlFor="haccp-required">Kräv signerad HACCP-journal innan dagsrapporten kan sparas</Label><Switch id="haccp-required" checked={required} onCheckedChange={setRequired} /></div>
    <Label className="block space-y-1">Gäller från<Input aria-label="Gäller från" className="min-h-11" type="date" value={from} onChange={e => setFrom(e.target.value)} /></Label>
    <fieldset className="space-y-2"><legend className="font-medium text-sm mb-2">Enheter som ingår</legend>{stores.filter(s => s.id !== day.store_id).map(s => <Label key={s.id} className="flex items-center gap-3 min-h-11"><Checkbox checked={covers.includes(s.id)} onCheckedChange={v => setCovers(v ? [...covers, s.id] : covers.filter(id => id !== s.id))} />{s.name}</Label>)}</fieldset>
    <Button variant="outline" className="min-h-11" disabled={action.isPending} onClick={() => action.mutate({ name: "haccp_store_settings_set", args: { _store_id: day.store_id, _required: required, _from: from || null, _covers: covers } }, { onSuccess: () => toast.success("Inställningarna är sparade"), onError: (e: any) => toast.error(e.message) })}>Spara inställningar</Button>
  </section>;
}