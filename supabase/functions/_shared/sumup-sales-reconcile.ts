import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { SumupClient, scrubCard, saleTransactionCode, profileDayBounds, profileDate } from "./sumup.ts";
import { processQueue } from "./sumup-process.ts";

export async function reconcileSales(db: SupabaseClient, m: any, date: string, key: string) {
  const bounds = profileDayBounds(date, m.timezone);
  const floor = Date.parse(m.sales_sync_from);
  const from = new Date(Math.max(floor, Date.parse(bounds.from))).toISOString();
  const client = new SumupClient(key);
  const wanted = from < bounds.to ? await client.searchSales(m.merchant_code, from, bounds.to) : [];
  const hits = wanted.filter(s => Date.parse(s.closed_at) >= Date.parse(from) && Date.parse(s.closed_at) < Date.parse(bounds.to));
  const chargedHits = new Set((await client.searchSales(m.merchant_code, from, bounds.to, ["CHARGED_BACK"])).map(s => s.id));
  const missing: string[] = [];
  let refetched = 0;
  for (const hit of hits) {
    const { data: seen, error } = await db.from("sumup_events").select("id,payload").eq("merchant_code", m.merchant_code).eq("external_id", hit.id).maybeSingle();
    if (error) throw error;
    if (seen) {
      if (chargedHits.has(hit.id)) {
        const { error: markError } = await db.from("sumup_events").update({ payload: { ...seen.payload, _sumup_chargeback: true } }).eq("id", seen.id); if (markError) throw markError;
      }
      continue;
    }
    const sale = await client.sale(m.merchant_code, hit.id);
    const { error: insertError } = await db.from("sumup_events").insert({ merchant_code: m.merchant_code, external_id: sale.id, event_type: "SALE", payload: { ...scrubCard(sale), _sumup_chargeback: chargedHits.has(sale.id) }, transaction_code: saleTransactionCode(sale), occurred_at: sale.closed_at, test_mode: m.test_mode, status: "koad" });
    if (insertError && insertError.code !== "23505") throw insertError;
    if (!insertError) { missing.push(hit.id); refetched++; }
  }
  await processQueue(db, { merchantCode: m.merchant_code, mode: "sales", limit: 500 });
  const local: any[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db.from("pos_transactions").select("id,external_id,total_ore,currency").eq("source", "sumup").eq("store_id", m.store_id).eq("currency", m.currency).eq("test_mode", m.test_mode).not("external_id", "like", "refund:%").gte("occurred_at", from).lt("occurred_at", bounds.to).order("id").range(offset, offset + 999);
    if (error) throw error;
    local.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) break;
  }
  const sumupTotal = hits.reduce((a, s) => a + Number(s.total_amount), 0);
  const localTotal = local.reduce((a, s) => a + Number(s.total_ore), 0);
  const diff = localTotal - sumupTotal;
  // Read both PAID and CHARGED_BACK over seven Zürich days, then obtain the
  // explicit chargeback subset. Search summaries do not expose payment status.
  const sevenDate = profileDate(new Date(Date.parse(bounds.to) - 7 * 86400000), m.timezone);
  const sevenFrom = new Date(Math.max(floor, Date.parse(profileDayBounds(sevenDate, m.timezone).from))).toISOString();
  const recent = await client.searchSales(m.merchant_code, sevenFrom, bounds.to);
  const charged = await client.searchSales(m.merchant_code, sevenFrom, bounds.to, ["CHARGED_BACK"]);
  let chargebacks = 0;
  for (const sale of charged) {
    if (!recent.some(r => r.id === sale.id)) continue;
    const { error } = await db.from("pos_transactions").update({ sumup_chargeback: true }).eq("source", "sumup").eq("external_id", sale.id).eq("store_id", m.store_id);
    if (error) throw error;
    chargebacks++;
  }
  return { merchant_code: m.merchant_code, recon_date: date, currency: m.currency, sumup_count: hits.length, sumup_total_minor: sumupTotal, local_count: local.length, local_total_minor: localTotal, diff_minor: diff, missing_external_ids: missing, refetched_count: refetched, receipt_filled_count: 0, status: diff || local.length !== hits.length ? "avvikelse" : "ok", message: diff || local.length !== hits.length ? `Antal SumUp ${hits.length}, Makrilltrade ${local.length}; beloppsdiff ${diff} minsta enheter; ${chargebacks} chargebacks` : null };
}
