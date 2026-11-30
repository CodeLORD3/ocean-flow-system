import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStaffAuth } from "@/contexts/StaffAuthContext";
import type { ShiftColleague } from "@/lib/shiftColleagues";

export function useShiftColleagues(from: string, to: string, manager = false, next = false) {
  const { user } = useStaffAuth();
  return useQuery({
    queryKey: ["shifts", "colleagues", user?.id, from, to, manager, next],
    enabled: Boolean(user),
    refetchInterval: 60_000,
    queryFn: async () => {
      const rows: ShiftColleague[] = [];
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await supabase.rpc("shift_colleagues", { _from: from, _to: to, _manager: manager, _next: next }).range(offset, offset + 499);
        if (error) throw error;
        rows.push(...(data ?? []));
        if (!data || data.length < 500) return rows;
      }
    },
  });
}