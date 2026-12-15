import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStaffAuth } from "@/contexts/StaffAuthContext";
import { useMyEmployeeIds, type OwnPublishedShift } from "@/hooks/useOwnPublishedShifts";
import { readAbsenceRows, readCompBalances } from "@/hooks/absenceRead";
import { workplaceToday } from "@/lib/shiftColleagues";
import type { Shift } from "@/lib/schedule";
import { absenceSummary, cancelledShiftsOnAbsenceDays, ownAbsenceByDate, type OwnAbsenceData, type OwnAbsenceMark } from "@/lib/ownAbsence";

/**
 * Läser bara den inloggades egna frånvaro. Filtret på egna anställnings-id
 * ligger alltid med, så att en chef med vidare läsrätt ändå bara får sin egen
 * frånvaro i sitt eget schema. Ingen läsning av andra personer görs här.
 */
export async function readOwnAbsence(employeeIds: string[], from: string, to: string): Promise<OwnAbsenceData> {
  if (!employeeIds.length) return { requests: [], days: [], types: [] };
  return readAbsenceRows(employeeIds, from, to);
}

/** Egna avbokade pass, endast läsning. Visas överstrukna på den egna frånvarodagen. */
export async function readOwnCancelledShifts(employeeIds: string[], from: string, to: string): Promise<OwnPublishedShift[]> {
  if (!employeeIds.length) return [];
  const { data, error } = await supabase.from("shifts")
    .select("*, stores(name)")
    .in("employee_id", employeeIds).eq("status", "cancelled")
    .gte("date", from).lte("date", to)
    .order("date").order("start_time").order("id")
    .range(0, 499);
  if (error) throw error;
  return ((data ?? []) as unknown as (Shift & { stores: { name: string } | null })[])
    .map(({ stores, ...shift }) => ({ ...shift, store_name: stores?.name ?? "Butik saknar namn" }));
}

const NONE = new Map<string, OwnAbsenceMark[]>();

/** Egen frånvaro per dag för det egna schemat, från och med `from` till och med `to`. */
export function useOwnAbsenceMarks(from: string, to: string, enabled = true) {
  const { user } = useStaffAuth();
  const ids = useMyEmployeeIds(enabled);
  const idKey = [...(ids.data ?? [])].sort().join(",");
  const active = enabled && Boolean(ids.data?.length);
  const query = useQuery({
    queryKey: ["absence", "own-marks", user?.id, idKey, from, to],
    enabled: active,
    queryFn: () => readOwnAbsence(ids.data ?? [], from, to),
  });
  const cancelled = useQuery({
    queryKey: ["shifts", "own-cancelled", user?.id, idKey, from, to],
    enabled: active,
    queryFn: () => readOwnCancelledShifts(ids.data ?? [], from, to),
  });
  const marks = useMemo(
    () => (query.data ? ownAbsenceByDate({ ...query.data, employeeIds: idKey ? idKey.split(",") : [], from, to, today: workplaceToday() }) : NONE),
    [query.data, idKey, from, to],
  );
  const cancelledByDate = useMemo(() => cancelledShiftsOnAbsenceDays(cancelled.data ?? [], marks), [cancelled.data, marks]);
  return { marks, cancelledByDate, isLoading: query.isLoading, error: query.error };
}

/** Den inloggades egen sammanställning för året och vald månad, plus kompsaldo. */
export function useOwnAbsenceSummary(year: number, month: number) {
  const { user } = useStaffAuth();
  const ids = useMyEmployeeIds();
  const idKey = [...(ids.data ?? [])].sort().join(",");
  const query = useQuery({
    queryKey: ["absence", "own-summary", user?.id, idKey, year],
    enabled: Boolean(ids.data?.length),
    queryFn: async () => {
      const [absence, comp] = await Promise.all([
        readOwnAbsence(ids.data ?? [], `${year}-01-01`, `${year}-12-31`),
        readCompBalances(ids.data ?? []),
      ]);
      return { absence, comp };
    },
  });
  const summary = useMemo(
    () => (query.data ? absenceSummary({ ...query.data.absence, employeeIds: idKey ? idKey.split(",") : [], year, month, today: workplaceToday() }) : null),
    [query.data, idKey, year, month],
  );
  const compBalanceMinutes = query.data?.comp.length ? query.data.comp.reduce((total, row) => total + Number(row.balance_minutes ?? 0), 0) : null;
  return { summary, compBalanceMinutes, isLoading: query.isLoading, error: query.error };
}
