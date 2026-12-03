import { useQuery } from "@tanstack/react-query";
import { FileText } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

const BUCKET = "haccp-dokument";

/** Journaler, provtagningsplan och bilagor för butiken, sparade i lagringen per butik. */
export default function HaccpDocuments({ storeId }: { storeId: string }) {
  const files = useQuery({
    queryKey: ["haccp-dokument", storeId],
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(BUCKET).list(storeId, { sortBy: { column: "name", order: "asc" } });
      if (error) throw error;
      return (data ?? []).filter(f => f.id);
    },
  });
  const open = async (name: string) => {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(`${storeId}/${name}`, 600, { download: name });
    if (error || !data) return toast.error("Kunde inte öppna dokumentet");
    window.location.href = data.signedUrl;
  };
  if (files.isLoading) return <section className="space-y-2"><h2 className="font-heading text-lg">Journaler och bilagor</h2><p>Hämtar dokument…</p></section>;
  if (files.isError) return <section className="space-y-2"><h2 className="font-heading text-lg">Journaler och bilagor</h2><p role="alert">Kunde inte hämta dokumenten</p></section>;
  if (!files.data?.length) return null;
  return <section className="space-y-2">
    <h2 className="font-heading text-lg">Journaler och bilagor</h2>
    <ul className="divide-y divide-border border-y border-border">
      {files.data.map(f => <li key={f.name}><Button variant="ghost" className="h-auto min-h-11 w-full justify-start gap-3 whitespace-normal py-3 text-left" onClick={() => open(f.name)}><FileText className="h-5 w-5 shrink-0" /><span className="min-w-0 break-words">{f.name.replace(/\.[^.]+$/, "")}</span></Button></li>)}
    </ul>
  </section>;
}
