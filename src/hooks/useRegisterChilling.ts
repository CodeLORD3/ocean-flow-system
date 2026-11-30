import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface ChillingInput { lot_id: string; start_at: string; end_at: string; start_temp_c: number | null; end_temp_c: number; comment: string | null }
export function useRegisterChilling() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: async (input: ChillingInput) => {
    const user = (await supabase.auth.getUser()).data.user;
    const { data: staff } = await supabase.from("staff").select("id").eq("user_id", user?.id ?? "").maybeSingle();
    const { data, error } = await supabase.from("chilling_records").insert({ ...input, recorded_by: staff?.id ?? null }).select("status").single();
    if (error) throw error;
    return data;
  }, onSuccess: () => { for (const key of ["chilling_records", "deviations", "haccp_day"]) qc.invalidateQueries({ queryKey: [key] }); } });
}