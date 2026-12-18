import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { SickAttestData } from "@/lib/sickAttest";

const KEY = "sick-attest";

async function rpc(fn: string, args: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(fn as never, args as never);
  if (error) throw error;
  return data as unknown;
}

/** Underlag för sjukdagsattest och sjukperioder. Databasen släpper bara in admin/HR och godkännarna. */
export function useSickAttestData(from: string, enabled = true) {
  return useQuery({
    queryKey: [KEY, from],
    enabled,
    retry: false,
    queryFn: async () => (await rpc("sick_attest_data", { _from: from })) as SickAttestData,
  });
}

function useSickMutation<T>(run: (input: T) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: run, onSuccess: () => qc.invalidateQueries({ queryKey: [KEY] }) });
}

export const useDecideSickDay = () =>
  useSickMutation((i: { employeeId: string; day: string; approve: boolean; note?: string }) =>
    rpc("decide_sick_day", { _employee_id: i.employeeId, _day: i.day, _approve: i.approve, _note: i.note ?? null }));

export const useSetSickMedicalCert = () =>
  useSickMutation((i: { periodId: string; received: boolean }) =>
    rpc("set_sick_medical_cert", { _period_id: i.periodId, _received: i.received }));

export const useSetSickProtection = () =>
  useSickMutation((i: { employeeId: string; kind: string | null }) =>
    rpc("set_sick_protection", { _employee_id: i.employeeId, _kind: i.kind, _note: null }));
