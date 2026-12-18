import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { absenceKeys } from "@/hooks/useAbsence";
import type { AbsenceDayTimes } from "@/lib/absenceTime";

export interface AbsenceDayTimeRow extends AbsenceDayTimes { request_id: string; hours: number | string | null }
export interface AbsencePrefillShift { date: string; start_time: string; end_time: string; break_minutes: number | null; status: string }

const CHUNK = 100;
const PAGE = 500;

/** Frånvarodagarnas klockslag för de angivna ansökningarna. Läsreglerna i databasen avgör vad som kommer tillbaka. */
export async function readAbsenceDayTimes(requestIds: string[]): Promise<AbsenceDayTimeRow[]> {
  const rows: AbsenceDayTimeRow[] = [];
  for (let start = 0; start < requestIds.length; start += CHUNK) {
    for (let offset = 0; ; offset += PAGE) {
      const { data, error } = await supabase.from("absence_days")
        .select("request_id, date, start_time, end_time, hours")
        .in("request_id", requestIds.slice(start, start + CHUNK))
        .order("date").order("id")
        .range(offset, offset + PAGE - 1);
      if (error) throw error;
      rows.push(...((data ?? []) as AbsenceDayTimeRow[]));
      if ((data ?? []).length < PAGE) break;
    }
  }
  return rows;
}

/** Klockslag per ansökan, för listor som visar hela frånvaron. */
export function useAbsenceDayTimes(requestIds: string[]) {
  const key = [...new Set(requestIds)].sort().join(",");
  const query = useQuery({
    queryKey: [...absenceKeys.all, "day-times", key],
    enabled: Boolean(key),
    queryFn: () => readAbsenceDayTimes(key.split(",")),
  });
  const byRequest = useMemo(() => {
    const map = new Map<string, AbsenceDayTimeRow[]>();
    for (const row of query.data ?? []) map.set(row.request_id, [...(map.get(row.request_id) ?? []), row]);
    return map;
  }, [query.data]);
  const byRequestDay = useMemo(() => new Map((query.data ?? []).map((row) => [`${row.request_id}|${row.date}`, row])), [query.data]);
  return { byRequest, byRequestDay, isLoading: query.isLoading, isError: query.isError };
}

/**
 * Personens pass under perioden, som frånvarotiderna förifylls från.
 * Publicerade pass går före; finns inget publicerat pass den dagen används det som finns.
 */
export function useAbsencePrefillShifts(employeeId: string | null | undefined, from: string, to: string | null | undefined, enabled = true) {
  const last = to && to >= from ? to : from;
  return useQuery({
    queryKey: ["shifts", "absence-prefill", employeeId ?? "none", from, last],
    enabled: enabled && Boolean(employeeId && from),
    queryFn: async () => {
      const { data, error } = await supabase.from("shifts")
        .select("id, date, start_time, end_time, break_minutes, status")
        .eq("employee_id", employeeId as string)
        .gte("date", from).lte("date", last)
        .order("date").order("start_time").order("id")
        .range(0, 999);
      if (error) throw error;
      const all = (data ?? []) as AbsencePrefillShift[];
      const publishedDates = new Set(all.filter((shift) => shift.status === "published").map((shift) => shift.date));
      return all.filter((shift) => shift.status === "published" || !publishedDates.has(shift.date));
    },
  });
}
