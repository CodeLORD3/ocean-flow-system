import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStaffAuth } from "@/contexts/StaffAuthContext";
import { useMyEmployeeIds } from "@/hooks/useOwnPublishedShifts";
import { workplaceToday } from "@/lib/shiftColleagues";
import {
  ownAbsenceByDate,
  type OwnAbsenceData,
  type OwnAbsenceDayRow,
  type OwnAbsenceMark,
  type OwnAbsenceRequestRow,
  type OwnAbsenceTypeRow,
} from "@/lib/ownAbsence";

const PAGE = 500;

/**
 * Läser bara den inloggades egna frånvaro. Filtret på egna anställnings-id
 * ligger alltid med, så att en chef med vidare läsrätt ändå bara får sin egen
 * frånvaro i sitt eget schema. Ingen läsning av andra personer görs här.
 */
export async function readOwnAbsence(employeeIds: string[], from: string, to: string): Promise<OwnAbsenceData> {
  if (!employeeIds.length) return { requests: [], days: [], types: [] };
  const requests: OwnAbsenceRequestRow[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await supabase.from("absence_requests")
      .select("id, employee_id, absence_type_id, start_date, end_date, date_from, date_to, extent_pct, basis, status")
      .in("employee_id", employeeIds).neq("status", "cancelled")
      .lte("start_date", to).or(`end_date.gte.${from},end_date.is.null`)
      .order("start_date").order("id")
      .range(offset, offset + PAGE - 1);
    if (error) throw error;
    requests.push(...((data ?? []) as unknown as OwnAbsenceRequestRow[]));
    if ((data ?? []).length < PAGE) break;
  }
  if (!requests.length) return { requests, days: [], types: [] };
  const days: OwnAbsenceDayRow[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await supabase.from("absence_days")
      .select("request_id, employee_id, date, extent_pct, hours, shift_id")
      .in("employee_id", employeeIds).in("request_id", requests.map((request) => request.id))
      .order("date").order("id")
      .range(offset, offset + PAGE - 1);
    if (error) throw error;
    days.push(...((data ?? []) as unknown as OwnAbsenceDayRow[]));
    if ((data ?? []).length < PAGE) break;
  }
  const { data: types, error: typeError } = await supabase.from("absence_types")
    .select("id, code, name, is_sick").order("sort_order").range(0, 199);
  if (typeError) throw typeError;
  return { requests, days, types: (types ?? []) as OwnAbsenceTypeRow[] };
}

const NONE = new Map<string, OwnAbsenceMark[]>();

/** Egen frånvaro per dag för det egna schemat, från och med `from` till och med `to`. */
export function useOwnAbsenceMarks(from: string, to: string, enabled = true) {
  const { user } = useStaffAuth();
  const ids = useMyEmployeeIds(enabled);
  const idKey = [...(ids.data ?? [])].sort().join(",");
  const query = useQuery({
    queryKey: ["absence", "own-marks", user?.id, idKey, from, to],
    enabled: enabled && Boolean(ids.data?.length),
    queryFn: () => readOwnAbsence(ids.data ?? [], from, to),
  });
  const marks = useMemo(
    () => (query.data ? ownAbsenceByDate({ ...query.data, employeeIds: idKey ? idKey.split(",") : [], from, to, today: workplaceToday() }) : NONE),
    [query.data, idKey, from, to],
  );
  return { marks, isLoading: query.isLoading, error: query.error };
}
