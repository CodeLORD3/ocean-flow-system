import { useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { IndustryButton } from "@/components/industry";

interface Props {
  legalEntityId: string;
  agreementAreas: string[];
}

/** Varning + enkel plats att fylla i Fortnox-lönearten för efterjustering (beloppslöneart). */
export function RetroWageCodeNotice({ legalEntityId, agreementAreas }: Props) {
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [saving, setSaving] = useState(false);
  const trimmed = code.trim();

  const save = async () => {
    if (!trimmed) return;
    setSaving(true);
    const areas = agreementAreas.length ? agreementAreas : ["butik"];
    const { error } = await supabase.from("fortnox_wage_code_map").upsert(
      areas.map((area) => ({
        legal_entity_id: legalEntityId, agreement_area: area, line_type: "EFTERJUSTERING",
        fortnox_code: trimmed, paxml_code: trimmed, transaction_type: "salary", active: true,
        notes: "Efterjustering från tidigare period (belopp)",
      })),
      { onConflict: "legal_entity_id,agreement_area,line_type" },
    );
    setSaving(false);
    if (error) {
      toast.error(error.message.includes("row-level security") ? "Bara löneadmin kan lägga in lönearter" : error.message);
      return;
    }
    toast.success("Lönearten för efterjustering är sparad");
    qc.invalidateQueries({ queryKey: ["fortnox-wage-code-map", legalEntityId] });
  };

  return (
    <div className="mt-4 rounded-md border border-[hsl(var(--destructive))] p-4" role="alert">
      <p className="flex items-start gap-2 font-medium">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        Löneart för efterjustering saknas – lägg in Fortnox-lönearten under Löneartskoppling
      </p>
      <p className="ind-muted mt-1 text-sm">Perioden innehåller efterjusteringar och kan inte skickas förrän lönearten finns.</p>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 space-y-1 sm:max-w-[220px]">
          <Label htmlFor="retro-wage-code" className="text-xs">Fortnox-löneart (belopp)</Label>
          <Input id="retro-wage-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="T.ex. lönearts­nummer" />
        </div>
        <IndustryButton variant="primary" onClick={() => void save()} disabled={!trimmed || saving}>Spara löneart</IndustryButton>
      </div>
    </div>
  );
}
