import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { SellerReport } from '@/lib/sumupSellers';

export function useSellerAccess() {
  return useQuery({ queryKey: ['sumup-seller-access'], queryFn: async () => {
    const { data, error } = await supabase.rpc('sumup_seller_access');
    if (error) throw error;
    return data as { all: boolean; own: boolean };
  } });
}
export function useSellerProfiles(enabled: boolean) {
  return useQuery({ queryKey: ['sumup-seller-profiles'], enabled, queryFn: async () => {
    const { data, error } = await supabase.from('sumup_merchants').select('merchant_code,store_id,legal_entity_id,currency,timezone,label,stores(name)').order('merchant_code');
    if (error) throw error;
    return data ?? [];
  } });
}
export function useSellerReport(code: string | undefined, from: string, to: string, enabled: boolean) {
  return useQuery({ queryKey: ['sumup-seller-report', code, from, to], enabled: enabled && !!code && !!from && !!to && from <= to,
    queryFn: async () => {
      if (!code) throw new Error('Välj butik');
      const { data, error } = await supabase.rpc('sumup_seller_report', { _merchant_code: code, _from: from, _to: to });
      if (error) throw error;
      return data as unknown as SellerReport;
    } });
}
export function useSumupCashiers(code: string, store: string, company: string) {
  const queryClient = useQueryClient();
  const cashiers = useQuery({ queryKey: ['sumup-cashiers', code], queryFn: async () => {
    const { data, error } = await supabase.from('sumup_cashiers').select('*').eq('merchant_code', code).order('last_seen_at', { ascending: false }).order('user_id');
    if (error) throw error;
    return data ?? [];
  } });
  const people = useQuery({ queryKey: ['sumup-cashier-people', store, company], queryFn: async () => {
    const result: { id: string; first_name: string; last_name: string }[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabase.from('staff').select('id,first_name,last_name').eq('store_id', store).eq('legal_entity_id', company).order('last_name').order('id').range(offset, offset + 499);
      if (error) throw error;
      result.push(...(data ?? []));
      if ((data?.length ?? 0) < 500) break;
    }
    return result;
  } });
  const refresh = async () => {
    await Promise.all([queryClient.invalidateQueries({ queryKey: ['sumup-cashiers'] }), queryClient.invalidateQueries({ queryKey: ['sumup-seller-report'] }), queryClient.invalidateQueries({ queryKey: ['sumup-seller-access'] })]);
  };
  return { cashiers, people, refresh };
}