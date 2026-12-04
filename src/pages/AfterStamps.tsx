import { RetroAttestList } from "@/components/payroll/RetroAttestList";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useCanEditStamps } from "@/hooks/useCanEditStamps";
import { TimeFixView } from "@/components/staff/TimeFix";
import { ManualClockInPanel } from "@/components/staff/ManualClockIn";
import { ForgottenClockOutList } from "@/components/staff/ForgottenClockOut";
import { ManualStampAudit } from "@/components/staff/ManualStampAudit";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function AfterStamps() {
  const can = useCanEditStamps();
  const location = useLocation();
  const [selection, setSelection] = useState(location.search);
  const [tab, setTab] = useState("fix");
  useEffect(() => {
    if (location.pathname !== "/efterstamplingar") return;
    setSelection(location.search);
    setTab("fix");
  }, [location.pathname, location.search]);
  if (!can) return <p className="text-muted-foreground">Du har inte tillgång till efterstämplingar.</p>;
  const params = new URLSearchParams(selection);
  return <main className="mx-auto w-full min-w-0 max-w-4xl space-y-5">
    <h1 className="sl-h1 break-words">Registrera efterstämplingar</h1>
    <RetroAttestList title="Efterjusteringar att godkänna" />
    <div className="grid min-w-0 gap-x-6 md:grid-cols-2">
      <ManualClockInPanel />
      <ForgottenClockOutList showEmpty />
    </div>
    <Tabs value={tab} onValueChange={setTab} className="min-w-0">
      <TabsList className="grid h-auto w-full grid-cols-1 sm:grid-cols-3">
        <TabsTrigger className="min-h-12 whitespace-normal" value="fix">Rätta tider</TabsTrigger>
        <TabsTrigger className="min-h-12 whitespace-normal" value="log">Ändringslogg</TabsTrigger>
        <TabsTrigger className="min-h-12 whitespace-normal" value="retro">Efterjusteringar</TabsTrigger>
      </TabsList>
      <TabsContent value="fix" className="mx-auto max-w-2xl pt-3">
        <TimeFixView key={selection} prefill={{ employeeId: params.get("person") ?? undefined, day: params.get("dag") ?? undefined, clockIn: params.get("in") === "1", storeId: params.get("butik") }} />
      </TabsContent>
      <TabsContent value="log" className="pt-3"><ManualStampAudit /></TabsContent>
      <TabsContent value="retro" className="pt-3"><ManualStampAudit adjustmentsOnly /></TabsContent>
    </Tabs>
  </main>;
}