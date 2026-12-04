import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useCanEditStamps() {
  return useQuery({ queryKey: ["can_forgotten_clock_out"], queryFn: async () => {
    const { data, error } = await supabase.rpc("can_forgotten_clock_out");
    if (error) throw error;
    return Boolean(data);
  }, staleTime: 300_000 }).data === true;
}
