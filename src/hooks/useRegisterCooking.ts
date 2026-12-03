import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
export function useRegisterCooking() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: async (input: { lot_id: string; cook_start: string; cook_end: string; core_temp_c: number; comment: string | null; brine_temp_c?: number | null; brine_ph?: number | null }) => {
    const user = (await supabase.auth.getUser()).data.user;
    const { data: staff } = await supabase.from("staff").select("id").eq("user_id", user?.id ?? "").maybeSingle();
    const { data, error } = await supabase.from("cooking_records").insert({ ...input, recorded_by: staff?.id ?? null }).select("status").single();
    if (error) throw error;
    return data;
  }, onSuccess: () => { for (const key of ["cooking_records", "deviations", "haccp_day"]) qc.invalidateQueries({ queryKey: [key] }); } });
}