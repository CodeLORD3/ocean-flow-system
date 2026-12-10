import { useState } from "react";
import { Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { collectPurchasePages } from "@/lib/purchaseReportRows";
import { formatPurchaseReportsText, stockholmDate, type CopyReportLine } from "@/lib/purchaseReportsText";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export function CopyPurchaseReportsButton() {
  const [date, setDate] = useState(stockholmDate);
  const [busy, setBusy] = useState(false);
  const [manualText, setManualText] = useState("");

  async function copyReports() {
    setBusy(true);
    try {
      // Authenticated reads retain existing RLS, including archived reports for the date.
      const reports = await collectPurchasePages((from, to) => supabase.from("purchase_reports")
        .select("id,report_date,document_number,supplier_id,supplier_name_raw")
        .eq("report_date", date).order("created_at").order("id").range(from, to));
      if (!reports.length) {
        toast(date === stockholmDate() ? "Inga följesedlar idag" : "Inga följesedlar för valt datum");
        return;
      }
      const lines: CopyReportLine[] = [];
      for (let offset = 0; offset < reports.length; offset += 100) {
        lines.push(...await collectPurchasePages((from, to) => supabase.from("purchase_report_lines")
          .select("report_id,product_name,supplier_article_no,supplier_name,quantity,unit,kolli,lot_numbers,unit_price,vessel_name,vessel_reg,vessel_nation,catch_area")
          .in("report_id", reports.slice(offset, offset + 100).map(report => report.id))
          .order("created_at").order("id").range(from, to)));
      }
      const supplierIds = [...new Set(reports.flatMap(report => report.supplier_id ? [report.supplier_id] : []))];
      const suppliers: { id: string; name: string }[] = [];
      for (let offset = 0; offset < supplierIds.length; offset += 100) {
        const { data, error } = await supabase.from("suppliers").select("id,name").in("id", supplierIds.slice(offset, offset + 100));
        if (error) throw error;
        suppliers.push(...(data ?? []));
      }
      const text = formatPurchaseReportsText(date, reports, lines, suppliers);
      try {
        await navigator.clipboard.writeText(text);
        toast.success(`Kopierat: ${reports.length} följesedlar, ${lines.length} rader`);
      } catch {
        setManualText(text);
      }
    } catch (error) {
      toast.error("Kunde inte hämta följesedlar", { description: error instanceof Error ? error.message : String((error as { message?: string })?.message ?? error) });
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="flex min-w-0 flex-wrap items-center gap-2 border-b p-3">
      <Input aria-label="Datum för följesedlar" type="date" value={date} onChange={event => setDate(event.target.value)} disabled={busy} className="w-40 max-w-full font-mono tabular-nums" />
      <Button variant="outline" disabled={busy || !date} onClick={copyReports} className="h-auto min-h-11 max-w-full gap-2 whitespace-normal text-left">
        {busy ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <Copy className="h-4 w-4 shrink-0" />}
        {date === stockholmDate() ? "Kopiera dagens följesedlar" : "Kopiera följesedlar för valt datum"}
      </Button>
    </div>
    <Dialog open={!!manualText} onOpenChange={open => { if (!open) setManualText(""); }}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-2xl">
        <DialogHeader><DialogTitle>Kopiera följesedlar</DialogTitle><DialogDescription>Automatisk kopiering gick inte. Texten är markerad för manuell kopiering.</DialogDescription></DialogHeader>
        <Textarea aria-label="Följesedlar att kopiera" readOnly value={manualText} className="h-80 min-w-0 font-mono text-xs" onFocus={event => event.target.select()} onClick={event => event.currentTarget.select()} autoFocus />
        <Button variant="outline" onClick={() => setManualText("")}>Stäng</Button>
      </DialogContent>
    </Dialog>
  </>;
}