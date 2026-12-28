import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStaffAuth } from "@/contexts/StaffAuthContext";
import type { Shift } from "@/lib/schedule";

export type OwnPublishedShift = Shift & { store_name: string };

export function useMyEmployeeIds(enabled = true) {
  const { user } = useStaffAuth();
  return useQuery({
    queryKey: ["my_employee_ids", user?.id],
    enabled: enabled && Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_employee_ids");
      if (error) throw error;
      return (data ?? []).filter(Boolean);
    },
  });
}

// No store argument: personal shifts must never inherit a workplace filter.
export async function readOwnPublishedShifts(employeeIds: string[], from: string, to: string): Promise<OwnPublishedShift[]> {
  if (!employeeIds.length) return [];
  const rows: OwnPublishedShift[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase.from("shifts")
      .select("*, stores(name)")
      .in("employee_id", employeeIds).eq("status", "published")
      .gte("date", from).lte("date", to)
      .order("date").order("start_time").order("id")
      .range(offset, offset + 499);
    if (error) throw error;
    const page = (data ?? []) as unknown as (Shift & { stores: { name: string } | null })[];
    rows.push(...page.map(({ stores, ...shift }) => ({ ...shift, store_name: stores?.name ?? "Butik saknar namn" })));
    if (page.length < 500) return rows;
  }
}

export function useOwnPublishedShifts(from: string, to: string, enabled = true) {
  const { user } = useStaffAuth();
  const ids = useMyEmployeeIds(enabled);
  const query = useQuery({
    queryKey: ["shifts", "own-published", user?.id, [...(ids.data ?? [])].sort().join(","), from, to],
    enabled: enabled && Boolean(ids.data?.length),
    queryFn: () => readOwnPublishedShifts(ids.data ?? [], from, to),
    refetchInterval: 60_000,
  });
  // Kopplingen till anställningen läses först. Väntan eller fel där får aldrig visas som "inga pass".
  return { ...query, isLoading: ids.isLoading || query.isLoading, error: ids.error ?? query.error };
}

export function ownShiftsOutsideStore(shifts: OwnPublishedShift[], storeId: string | null) {
  return storeId ? shifts.filter(shift => shift.store_id !== storeId) : shifts;
}

export function ownShiftCalendarEntries(shifts: OwnPublishedShift[]) {
  return shifts.map(shift => [shift.date, {
    key: `shift:${shift.id}`, kind: "shift" as const, name: "Du",
    label: `${shift.start_time.slice(0, 5)}–${shift.end_time.slice(0, 5)} · ${shift.store_name}`,
    note: shift.note, pending: false,
  }] as const);
}