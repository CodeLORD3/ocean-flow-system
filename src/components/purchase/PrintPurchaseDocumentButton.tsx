import { useState } from "react";
import { Loader2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { printPurchaseDocument } from "@/lib/printPurchaseDocument";

export function PrintPurchaseDocumentButton({ reportId, fileUrl, fileName }: { reportId: string; fileUrl: string | null; fileName: string }) {
  const [loading, setLoading] = useState(false);
  if (!fileUrl) return null;
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="h-auto min-h-8 max-w-full gap-1.5 whitespace-normal text-xs"
      disabled={loading}
      onClick={async (event) => {
        event.stopPropagation();
        setLoading(true);
        try { await printPurchaseDocument(reportId, fileName); }
        catch (error) {
          toast({ title: "Kunde inte öppna följesedeln", description: error instanceof Error ? error.message : "Försök igen.", variant: "destructive" });
        } finally { setLoading(false); }
      }}
    >
      {loading ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" /> : <Printer className="h-3.5 w-3.5 shrink-0" />}
      Skriv ut följesedel
    </Button>
  );
}