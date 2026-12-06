import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
export type S3Status = { merchant_code: string; currency: string; label: string; has_price_list: boolean; price_count: number; price_minor: number; chargebacks: { id: string; external_receipt_no: string | null; occurred_at: string; total_ore: number }[]; refunds: { id: string; external_receipt_no: string | null; occurred_at: string; total_ore: number }[] };
export function useSumupS3() {
  return useQuery({ queryKey: ['sumup-s3-status'], queryFn: async () => {
    const { data, error } = await supabase.rpc('sumup_s3_status'); if (error) throw error;
    return data as unknown as S3Status[];
  } });
}
export function useSumupPayouts() {
  return useQuery({ queryKey: ['sumup-payouts'], queryFn: async () => {
    const rows = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabase.from('sumup_payouts').select('*').gte('payout_date', new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10)).order('payout_date', { ascending: false }).order('merchant_code').order('payout_id').range(offset, offset + 499);
      if (error) throw error; rows.push(...(data ?? [])); if ((data?.length ?? 0) < 500) break;
    }
    return rows;
  } });
}