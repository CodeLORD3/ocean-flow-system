import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Godkännare av efterjusteringar (tabellen retro_approvers, prövas i databasen). */
export function useIsRetroApprover() {
  return useQuery({ queryKey: ["is_retro_approver"], queryFn: async () => {
    const { data, error } = await supabase.rpc("is_retro_approver");
    if (error) throw error;
    return Boolean(data);
  }, staleTime: 300_000 }).data === true;
}
