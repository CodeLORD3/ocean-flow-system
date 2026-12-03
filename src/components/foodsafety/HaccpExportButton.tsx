import { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { buildHaccpExportPdf } from "@/lib/haccpExport";

const minusDays = (d: string, n: number) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() - n); return x.toISOString().slice(0, 10); };

export default function HaccpExportButton({ storeId, storeName, today, exportedBy }: { storeId: string; storeName: string; today: string; exportedBy: string }) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(minusDays(today, 30));
  const [to, setTo] = useState(today);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const { doc, file, exportedAt } = await buildHaccpExportPdf({ storeId, storeName, from, to, exportedBy });
      doc.save(file);
      toast.success(`Utdraget är exporterat ${exportedAt}`);
      setOpen(false);
    } catch (e: any) {
      toast.error(e?.message || "Kunde inte skapa utdraget");
    } finally { setBusy(false); }
  };
  return <>
    <Button variant="outline" className="min-h-11" onClick={() => setOpen(true)}><FileDown className="h-4 w-4" />Exportera PDF</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader><DialogTitle>Exportera HACCP-utdrag</DialogTitle><DialogDescription>Hämtar aktuella uppgifter för {storeName} direkt ur Makrilltrade. Utdraget märks med exporttiden.</DialogDescription></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Label className="space-y-1">Från<Input aria-label="Från datum" className="min-h-11" type="date" value={from} max={to} onChange={e => e.target.value && setFrom(e.target.value)} /></Label>
          <Label className="space-y-1">Till<Input aria-label="Till datum" className="min-h-11" type="date" value={to} min={from} max={today} onChange={e => e.target.value && setTo(e.target.value)} /></Label>
        </div>
        <DialogFooter><Button className="min-h-11" disabled={busy || from > to} onClick={run}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}Skapa PDF</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
