import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { readAbsenceRows } from "@/hooks/absenceRead";
import { useIsHrAdmin } from "@/hooks/useProductionDone";
import { attestAbsenceIndex, type AttestSickPeriodRow } from "@/lib/attestAbsence";
import { workplaceToday } from "@/lib/shiftColleagues";

const PAGE = 500;

async function readSickPeriods(from: string, to: string): Promise<AttestSickPeriodRow[]> {
  const rows: AttestSickPeriodRow[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await supabase.from("sick_periods")
      .select("id, employee_id, first_day, last_day")
      .lte("first_day", to).or(`last_day.gte.${from},last_day.is.null`)
      .order("first_day").order("id")
      .range(offset, offset + PAGE - 1);
    if (error) throw error;
    rows.push(...((data ?? []) as unknown as AttestSickPeriodRow[]));
    if ((data ?? []).length < PAGE) break;
  }
  return rows;
}

/**
 * Godkänd frånvaro per person och dag för attesten. Databasens läsregler avgör
 * vilka personer som kommer med; anledningen visas bara för admin/HR.
 */
export function useAttestAbsence(from: string, to: string) {
  const { data: hrAdmin } = useIsHrAdmin();
  const query = useQuery({
    queryKey: ["attest-absence", from, to],
    queryFn: async () => {
      const [absence, sickPeriods] = await Promise.all([readAbsenceRows(null, from, to), readSickPeriods(from, to)]);
      return { ...absence, sickPeriods };
    },
  });
  const index = useMemo(
    () => (query.data ? attestAbsenceIndex({ ...query.data, from, to, today: workplaceToday(), showReason: hrAdmin === true }) : new Map()),
    [query.data, from, to, hrAdmin],
  );
  return { index, error: query.error };
}
