import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Checkbox } from "@/components/ui/checkbox";
import type { Json } from "@/integrations/supabase/types";
import { previewStamp, retroMessage, signedNumber, type StampOperation, type StampPreview } from "@/lib/manualStampRetro";

export function useStampPreview(operation: StampOperation, payload: Json, note: string, enabled: boolean) {
  const key = JSON.stringify(payload);
  const [confirmedToken, setConfirmedToken] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["manual_stamp_preview", operation, key], enabled,
    queryFn: () => previewStamp(operation, payload, note), retry: false, staleTime: 0,
  });
  useEffect(() => setConfirmedToken(null), [key]);
  const paid = query.data?.changes.some((c) => c.paid) ?? false;
  return { ...query, ready: enabled && !query.isFetching && !query.isError && Boolean(query.data) && (!paid || confirmedToken === query.data?.token),
    confirmed: confirmedToken === query.data?.token, confirm: (value: boolean) => setConfirmedToken(value ? query.data?.token ?? null : null) };
}

export function ManualStampRetroPreview({ preview, loading, error, confirmed, onConfirm }: {
  preview?: StampPreview; loading: boolean; error: Error | null; confirmed: boolean; onConfirm: (v: boolean) => void;
}) {
  if (loading) return <p className="text-sm text-muted-foreground" role="status">Kontrollerar löneperiod och efterjustering…</p>;
  if (error) return <p className="text-sm text-destructive" role="alert">{error.message}</p>;
  const paid = preview?.changes.filter((c) => c.paid) ?? [];
  if (!paid.length) return null;
  return <div className="space-y-3 border-l-4 border-primary bg-muted p-3 text-sm" role="status">
    {paid.map((c) => <div key={`${c.employee_id}-${c.day}`} className="space-y-1">
      <p className="font-medium">{retroMessage(c)}</p>
      <p className="font-mono tabular-nums">{(c.before.minutes / 60).toLocaleString("sv-SE")} → {(c.after.minutes / 60).toLocaleString("sv-SE")} h · rast {c.before.break} → {c.after.break} min</p>
      <p>OB: {Object.entries(c.ob_diff ?? {}).map(([pct, h]) => `${pct} %: ${signedNumber(h)} h`).join(" · ")}</p>
    </div>)}
    <label className="flex min-h-11 cursor-pointer items-start gap-2">
      <Checkbox className="mt-1" checked={confirmed} onCheckedChange={(v) => onConfirm(v === true)} />
      <span>Jag bekräftar efterjusteringen på nästa lön. Den tidigare löneperioden ändras inte.</span>
    </label>
  </div>;
}