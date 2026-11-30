import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { haccpToday, type HaccpDay, type HaccpStatus } from "@/lib/haccp";

export async function haccpRpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabase as any).rpc(name, args);
  if (error) throw error;
  return data as T;
}
export async function fetchHaccpStatus(storeId: string, day?: string): Promise<HaccpStatus | null> {
  try { return await haccpRpc<HaccpStatus>("haccp_day_status", { _store_id: storeId, _day: day ?? null }); }
  catch { return null; }
}
export function useHaccpStatus(storeId: string | null, day = haccpToday()) {
  return useQuery({ queryKey: ["haccp_status", storeId, day], enabled: !!storeId, refetchInterval: 30_000,
    queryFn: () => storeId ? fetchHaccpStatus(storeId, day) : null });
}
export function useHaccpDay(storeId: string | null, day: string) {
  return useQuery({ queryKey: ["haccp_day", storeId, day], enabled: !!storeId, refetchInterval: 30_000,
    queryFn: () => haccpRpc<HaccpDay>("haccp_day_get", { _store_id: storeId, _day: day }) });
}
export function useHaccpAction() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ name, args }: { name: string; args: Record<string, unknown> }) => haccpRpc<HaccpDay>(name, args),
    onSuccess: () => { for (const key of ["haccp_day", "haccp_status", "haccp_history", "dagsavslut", "stores"]) qc.invalidateQueries({ queryKey: [key] }); } });
}
export type HaccpHistoryRow = { day: string; status: string; signed_by_name: string | null; signed_at: string | null; deviation_count: number };
export function useHaccpHistory(storeId: string | null, allowed: boolean) {
  const today = haccpToday();
  const from = new Date(`${today}T12:00:00Z`); from.setUTCDate(from.getUTCDate() - 29);
  return useQuery({ queryKey: ["haccp_history", storeId, today], enabled: !!storeId && allowed,
    queryFn: () => haccpRpc<HaccpHistoryRow[]>("haccp_day_history", { _store_id: storeId, _from: from.toISOString().slice(0, 10), _to: today }) });
}