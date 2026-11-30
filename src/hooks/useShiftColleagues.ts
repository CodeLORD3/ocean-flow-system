import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStaffAuth } from "@/contexts/StaffAuthContext";
import { workplaceToday, type ShiftColleague } from "@/lib/shiftColleagues";

export function useShiftColleagues() {
  const { user } = useStaffAuth();
  const today = workplaceToday();
  return useQuery({
    queryKey: ["shifts", "colleagues-today", user?.id, today],
    enabled: Boolean(user),
    refetchInterval: 60_000,
    queryFn: async () => {
      const rows: ShiftColleague[] = [];
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await supabase.rpc("shift_colleagues", { _from: today, _to: today }).range(offset, offset + 499);
        if (error) throw error;
        rows.push(...(data ?? []));
        if (!data || data.length < 500) return rows;
      }
    },
  });
}