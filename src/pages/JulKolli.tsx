import { useState } from "react";
import { Plus, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  JUL_KOLLI_MOTTAGARE, JUL_KOLLI_ORDERRAD, JUL_KOLLI_RADER, printJulKolli,
  type KolliKalla, type KolliRad, type KolliTyp,
} from "@/lib/julKolli";

type Rad = KolliRad & { id: number; med: boolean };

const selectClass = "h-10 w-full rounded-md border border-input bg-background px-2 text-sm";

export default function JulKolli() {
  const [mottagare, setMottagare] = useState(JUL_KOLLI_MOTTAGARE);
  const [orderrad, setOrderrad] = useState(JUL_KOLLI_ORDERRAD);
  const [rader, setRader] = useState<Rad[]>(() => JUL_KOLLI_RADER.map((r, i) => ({ ...r, id: i + 1, med: true })));
  const [nextId, setNextId] = useState(JUL_KOLLI_RADER.length + 1);

  const valda = rader.filter(r => r.med);
  const andra = (id: number, patch: Partial<Rad>) => setRader(rs => rs.map(r => r.id === id ? { ...r, ...patch } : r));
  const laggTill = () => {
    setRader(rs => rs.concat([{ id: nextId, med: true, typ: "Kyl", kalla: "Köp extra", namn: "", antal: "", vikt: "" }]));
    setNextId(nextId + 1);
  };
  const skrivUt = () => {
    if (valda.length === 0) { toast.error("Kryssa i minst en rad."); return; }
    printJulKolli(valda, mottagare, orderrad).catch(() => toast.error("Utskriften kunde inte startas. Försök igen."));
  };

  return <div className="space-y-6 min-w-0">
    <header>
      <h1 className="text-3xl font-semibold">Kollietiketter svenska varor</h1>
      <p className="text-muted-foreground">Svenska varor till Zollikon, order vecka 51, leverans 16.12.2026</p>
    </header>

    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1 min-w-0">
        <Label htmlFor="kolli-mottagare">Mottagare</Label>
        <Input id="kolli-mottagare" value={mottagare} onChange={e => setMottagare(e.target.value)} />
      </div>
      <div className="space-y-1 min-w-0">
        <Label htmlFor="kolli-orderrad">Orderrad</Label>
        <Input id="kolli-orderrad" value={orderrad} onChange={e => setOrderrad(e.target.value)} />
      </div>
    </div>

    <div className="space-y-2">
      <Button size="lg" onClick={skrivUt} disabled={valda.length === 0}>
        <Printer className="mr-2 h-4 w-4" />Skriv ut ({valda.length} etiketter)
      </Button>
      <p className="text-sm text-muted-foreground">Skrivare: Brother QL-800. Pappersstorlek om 62mm, marginaler Inga, skala 100.</p>
    </div>

    <table className="block w-full text-sm lg:table">
      <thead className="hidden lg:table-header-group">
        <tr className="text-left text-muted-foreground">
          <th className="py-2 pr-2 font-medium">Ta med</th>
          <th className="py-2 pr-2 font-medium">Namn</th>
          <th className="py-2 pr-2 font-medium">Antal</th>
          <th className="py-2 pr-2 font-medium">Vikt</th>
          <th className="py-2 pr-2 font-medium">Kyl/Torr</th>
          <th className="py-2 pr-2 font-medium">Källa</th>
          <th className="py-2 font-medium"><span className="sr-only">Ta bort</span></th>
        </tr>
      </thead>
      <tbody className="block divide-y lg:table-row-group">
        {rader.map((r, i) => <tr key={r.id} className={`grid grid-cols-2 gap-2 py-3 lg:table-row ${r.med ? "" : "opacity-60"}`}>
          <td className="col-span-2 flex items-center gap-2 lg:table-cell lg:w-16 lg:py-1 lg:pr-2">
            <input id={`kolli-med-${r.id}`} type="checkbox" className="h-5 w-5" checked={r.med}
              onChange={e => andra(r.id, { med: e.target.checked })} aria-label={`Ta med rad ${i + 1}`} />
            <label htmlFor={`kolli-med-${r.id}`} className="text-muted-foreground lg:hidden">Ta med, rad {i + 1}</label>
          </td>
          <td className="col-span-2 min-w-0 lg:table-cell lg:py-1 lg:pr-2">
            <Input value={r.namn} placeholder="Namn" aria-label={`Namn rad ${i + 1}`} onChange={e => andra(r.id, { namn: e.target.value })} />
          </td>
          <td className="min-w-0 lg:table-cell lg:w-44 lg:py-1 lg:pr-2">
            <Input value={r.antal} placeholder="Antal" aria-label={`Antal rad ${i + 1}`} onChange={e => andra(r.id, { antal: e.target.value })} />
          </td>
          <td className="min-w-0 lg:table-cell lg:w-32 lg:py-1 lg:pr-2">
            <Input value={r.vikt} placeholder="Vikt" aria-label={`Vikt rad ${i + 1}`} onChange={e => andra(r.id, { vikt: e.target.value })} />
          </td>
          <td className="min-w-0 lg:table-cell lg:w-24 lg:py-1 lg:pr-2">
            <select className={selectClass} value={r.typ} aria-label={`Kyl eller torr rad ${i + 1}`}
              onChange={e => andra(r.id, { typ: e.target.value as KolliTyp })}>
              <option value="Kyl">Kyl</option><option value="Torr">Torr</option>
            </select>
          </td>
          <td className="min-w-0 lg:table-cell lg:w-32 lg:py-1 lg:pr-2">
            <select className={selectClass} value={r.kalla} aria-label={`Källa rad ${i + 1}`}
              onChange={e => andra(r.id, { kalla: e.target.value as KolliKalla })}>
              <option value="Köp extra">Köp extra</option><option value="Hemköp">Hemköp</option>
            </select>
          </td>
          <td className="col-span-2 lg:table-cell lg:w-28 lg:py-1">
            <Button variant="ghost" size="sm" onClick={() => setRader(rs => rs.filter(x => x.id !== r.id))}>
              <Trash2 className="mr-1 h-4 w-4" />Ta bort
            </Button>
          </td>
        </tr>)}
      </tbody>
    </table>

    <Button variant="outline" onClick={laggTill}><Plus className="mr-2 h-4 w-4" />Lägg till rad</Button>
  </div>;
}
