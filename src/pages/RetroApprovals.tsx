import { RetroAttestList } from "@/components/payroll/RetroAttestList";
import { useIsRetroApprover } from "@/hooks/useIsRetroApprover";

export default function RetroApprovals() {
  const can = useIsRetroApprover();
  if (!can) return <p className="text-muted-foreground">Du har inte behörighet att godkänna efterjusteringar.</p>;
  return <main className="mx-auto w-full min-w-0 max-w-4xl space-y-5">
    <h1 className="sl-h1 break-words">Efterjusteringar att godkänna</h1>
    <p className="text-sm text-muted-foreground">Gäller tid som ändrats i efterhand för en lön som redan är utbetald. Det räcker att en godkännare beslutar.</p>
    <RetroAttestList title="Efterjusteringar att godkänna" />
  </main>;
}
