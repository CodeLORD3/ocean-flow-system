import { supabase } from "@/integrations/supabase/client";
import type { OwnAbsenceData, OwnAbsenceDayRow, OwnAbsenceRequestRow, OwnAbsenceTypeRow } from "@/lib/ownAbsence";

const PAGE = 500;
const CHUNK = 100;

export interface CompBalanceRow { employee_id: string; balance_minutes: number }

/**
 * Läser frånvaro. `employeeIds` null betyder inget personfilter: då avgör
 * databasens läsregler ensamma vad som kommer tillbaka (adminöversikten).
 * Det egna schemat skickar alltid egna anställnings-id.
 */
export async function readAbsenceRows(employeeIds: string[] | null, from: string, to: string): Promise<OwnAbsenceData> {
  if (employeeIds && !employeeIds.length) return { requests: [], days: [], types: [] };
  const requests: OwnAbsenceRequestRow[] = [];
  for (let offset = 0; ; offset += PAGE) {
    let query = supabase.from("absence_requests")
      .select("id, employee_id, absence_type_id, start_date, end_date, date_from, date_to, extent_pct, basis, status, start_time, end_time");
    if (employeeIds) query = query.in("employee_id", employeeIds);
    const { data, error } = await query.neq("status", "cancelled")
      .lte("start_date", to).or(`end_date.gte.${from},end_date.is.null`)
      .order("start_date").order("id")
      .range(offset, offset + PAGE - 1);
    if (error) throw error;
    requests.push(...((data ?? []) as unknown as OwnAbsenceRequestRow[]));
    if ((data ?? []).length < PAGE) break;
  }
  if (!requests.length) return { requests, days: [], types: [] };
  const days: OwnAbsenceDayRow[] = [];
  const requestIds = requests.map((request) => request.id);
  for (let start = 0; start < requestIds.length; start += CHUNK) {
    for (let offset = 0; ; offset += PAGE) {
      let query = supabase.from("absence_days").select("request_id, employee_id, date, extent_pct, hours, shift_id, start_time, end_time");
      if (employeeIds) query = query.in("employee_id", employeeIds);
      const { data, error } = await query.in("request_id", requestIds.slice(start, start + CHUNK))
        .order("date").order("id")
        .range(offset, offset + PAGE - 1);
      if (error) throw error;
      days.push(...((data ?? []) as unknown as OwnAbsenceDayRow[]));
      if ((data ?? []).length < PAGE) break;
    }
  }
  const { data: types, error: typeError } = await supabase.from("absence_types")
    .select("id, code, name, is_sick").order("sort_order").range(0, 199);
  if (typeError) throw typeError;
  return { requests, days, types: (types ?? []) as OwnAbsenceTypeRow[] };
}

/** Aktuellt kompsaldo som det står i systemet. Ingen rad betyder att inget saldo finns. */
export async function readCompBalances(employeeIds: string[] | null): Promise<CompBalanceRow[]> {
  if (employeeIds && !employeeIds.length) return [];
  let query = supabase.from("comp_balances").select("employee_id, balance_minutes");
  if (employeeIds) query = query.in("employee_id", employeeIds);
  const { data, error } = await query.order("employee_id").range(0, 999);
  if (error) throw error;
  return (data ?? []) as CompBalanceRow[];
}
