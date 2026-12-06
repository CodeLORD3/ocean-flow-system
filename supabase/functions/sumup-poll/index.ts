/**
 * SumUp → Makrill Trade, etapp 1: hämtning och kö (inga lagerrörelser).
 *
 * Kontrakt och testprotokoll: docs/sumup-integration.md
 *
 * Lägen:
 *   POST  {}                          → pollar alla aktiva merchants
 *   POST  { merchant_code }           → pollar en merchant
 *   POST  { action: "probe", merchant_code, transaction_id }
 *                                     → returnerar rå (kortskrubbad) JSON för
 *                                       transaktion + kvitto. Viktvarutestet.
 *   POST  { action: "health" }        → körningsstatus och larm
 *
 * Alla lägen utom "probe" körs av schemaläggaren med service-nyckel. Probe och
 * health kräver inloggad personal (JWT valideras i koden, verify_jwt = false).
 */
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import {
  SumupClient,
  interpretLine,
  majorToMinor,
  normalizePayment,
  parseNameWeight,
  scrubCard,
  interpretSaleItem,
  saleTransactionCode,
} from "../_shared/sumup.ts";

import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { processQueue } from "../_shared/sumup-process.ts";
import { fetchMemberLabels } from "../_shared/sumupMembers.ts";
import { syncPayouts } from "../_shared/sumupS3.ts";
import { z } from "npm:zod@3";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function service(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function requireStaff(req: Request, db: SupabaseClient): Promise<boolean> {
  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "");
  if (!token) return false;
  const { data } = await db.auth.getUser(token);
  if (!data?.user) return false;
  // Personalregistret avgör — samma spärr som i appen.
  const { data: staff } = await db
    .from("staff")
    .select("id")
    .eq("user_id", data.user.id)
    .maybeSingle();
  return !!staff;
}

type Merchant = {
  merchant_code: string;
  store_id: string;
  legal_entity_id: string;
  currency: string;
  test_mode: boolean;
  last_success_at: string | null;
  fail_streak: number;
  sales_sync_from: string;
  api_key_env: string;
  timezone: string;
  external_payment_means: string;
};

function keyFor(m: Merchant): string | null { return Deno.env.get(m.api_key_env) ?? null; }

async function requireAdmin(req: Request, db: SupabaseClient): Promise<boolean> {
  const { data } = await db.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, ""));
  if (!data.user) return false;
  const [admin, platform] = await Promise.all([db.rpc("has_role", { _user_id: data.user.id, _role: "admin" }), db.rpc("is_platform_admin", { _user_id: data.user.id })]);
  return admin.data === true || platform.data === true;
}

async function dryRunSale(db: SupabaseClient, m: Merchant, sale: any) {
  const { data: financial, error } = await db.rpc("sumup_sale_financials", { s: scrubCard(sale), external_means: m.external_payment_means });
  if (error) throw error;
  const lines = [];
  for (const raw of sale.items) {
    const line = interpretSaleItem(raw);
    let product = null;
    let matchedBy = "okopplad";
    let notStocked = raw.type !== "CATALOG";
    if (raw.type === "CATALOG") {
      if (line.sku) {
        const { data, error } = await db.from("products").select("id,sku,name,unit").ilike("sku", line.sku.replace(/[%_]/g, c => "\\" + c)).order("id").limit(1).maybeSingle();
        if (error) throw error;
        product = data; if (product) matchedBy = "sku";
      }
      let mapping = null;
      if (!product && line.catalogReference) {
        const { data, error } = await db.from("sumup_product_map").select("product_id,not_stocked").eq("merchant_code", m.merchant_code).eq("catalog_reference",line.catalogReference).order("id").limit(1).maybeSingle();
        if (error) throw error; mapping = data;
      }
      if (!mapping) {
        const { data, error } = await db.from("sumup_product_map").select("product_id,not_stocked,merchant_code").or(`merchant_code.eq.${m.merchant_code},merchant_code.is.null`).eq("external_name_key",line.cleanName.toLowerCase()).order("merchant_code", { nullsFirst: false }).order("id").limit(1).maybeSingle();
        if (error) throw error; mapping = data;
      }
      notStocked = !!mapping?.not_stocked;
      if (!product && mapping?.product_id) {
        const { data, error } = await db.from("products").select("id,sku,name,unit").eq("id",mapping.product_id).maybeSingle();
        if (error) throw error; product = data; matchedBy = "mappning";
      }
    }
    lines.push({ ...line, vatRate: sale.tax_mode === "NO_TAX" ? 0 : line.vatRate, reviewStatus: sale.tax_mode === "NO_TAX" ? "moms_saknas" : line.reviewStatus, product, matched_by: matchedBy, not_stocked: notStocked });
  }
  return { ...financial, currency: sale.currency.code, total_ore: sale.price.gross_amount, lines, dry_run: true };
}

/* --------------------------------------------------------------- produktmatch */

/**
 * Namnmatchning mot den lärande mappningen. Bekräftad mappning vinner, annars
 * exakt namn i produktregistret, annars räknas namnet upp som omatchat och
 * hamnar i granskningsvyn.
 */
async function matchProduct(
  db: SupabaseClient,
  merchantCode: string,
  name: string,
): Promise<{ product_id: string | null; unit: string | null; matched_by: string }> {
  const key = name.trim().toLowerCase();
  if (!key) return { product_id: null, unit: null, matched_by: "tomt_namn" };

  const { data: mapped } = await db
    .from("sumup_product_map")
    .select("product_id, unit, merchant_code")
    .eq("external_name_key", key)
    .order("merchant_code", { nullsFirst: false })
    .limit(2);
  const hit = mapped?.find((m: any) => m.merchant_code === merchantCode) ?? mapped?.[0];
  if (hit?.product_id) {
    return { product_id: hit.product_id, unit: hit.unit ?? null, matched_by: "mappning" };
  }

  const { data: exact } = await db
    .from("products")
    .select("id, unit")
    .ilike("name", name.trim())
    .eq("active", true)
    .limit(1)
    .maybeSingle();
  if (exact?.id) {
    await db.from("sumup_product_map").upsert(
      {
        merchant_code: merchantCode,
        external_name: name.trim(),
        product_id: exact.id,
        unit: exact.unit,
        last_seen_at: new Date().toISOString(),
      },
      { onConflict: "merchant_code,external_name_key", ignoreDuplicates: false },
    );
    return { product_id: exact.id, unit: exact.unit ?? null, matched_by: "namn" };
  }

  // Omatchat: räkna upp så granskningsvyn kan prioritera.
  const { data: existing } = await db
    .from("sumup_product_map")
    .select("id, unmatched_count")
    .eq("external_name_key", key)
    .is("product_id", null)
    .limit(1)
    .maybeSingle();
  if (existing?.id) {
    await db
      .from("sumup_product_map")
      .update({
        unmatched_count: (existing.unmatched_count ?? 0) + 1,
        last_seen_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
  } else {
    await db.from("sumup_product_map").insert({
      merchant_code: merchantCode,
      external_name: name.trim(),
      unmatched_count: 1,
    });
  }
  return { product_id: null, unit: null, matched_by: "omatchad" };
}

/* -------------------------------------------------------------------- pollning */

async function pollMerchant(db: SupabaseClient, m: Merchant, sinceOverride?: string | null) {
  const key = keyFor(m);
  const startedAt = new Date().toISOString();
  const since = sinceOverride
    ? new Date(sinceOverride).toISOString()
    : new Date(
        (m.last_success_at ? new Date(m.last_success_at).getTime() : Date.now() - 24 * 3600 * 1000) -
          5 * 60 * 1000,
      ).toISOString();

  const run = {
    mode: "transactions",
    merchant_code: m.merchant_code,
    started_at: startedAt,
    changes_since: since,
    test_mode: m.test_mode,
    fetched_count: 0,
    queued_count: 0,
    duplicate_count: 0,
    status: "kord",
    http_status: null as number | null,
    error_code: null as string | null,
    message: null as string | null,
  };

  if (!key) {
    run.status = "fel";
    run.error_code = "auth";
    run.message = `${m.api_key_env} saknas`;
    await finishRun(db, m, run, null);
    return run;
  }

  const client = new SumupClient(key);
  let latestTx: string | null = null;

  try {
    const history = await client.history(m.merchant_code, since);
    const wanted = history.filter((h: any) => {
      const type = String(h?.transaction_type ?? h?.type ?? "PAYMENT").toUpperCase();
      const status = String(h?.status ?? "").toUpperCase();
      return (
        ["PAYMENT", "REFUND"].includes(type) && ["SUCCESSFUL", "REFUNDED", "PAID"].includes(status)
      );
    });
    run.fetched_count = wanted.length;

    for (const h of wanted) {
      const externalId = String(h?.transaction_id ?? h?.id ?? "");
      if (!externalId) continue;

      const { data: seen } = await db
        .from("sumup_events")
        .select("id")
        .eq("merchant_code", m.merchant_code)
        .eq("external_id", externalId)
        .maybeSingle();
      if (seen?.id) {
        run.duplicate_count++;
        continue;
      }

      const tx = await client.transaction(m.merchant_code, externalId);
      let receipt: unknown = null;
      try {
        receipt = await client.receipt(m.merchant_code, externalId);
      } catch (_e) {
        // Kvittot kan dröja några sekunder efter betalningen — transaktionen
        // köas ändå, kvittonummret fylls på vid nattavstämningen.
        receipt = null;
      }

      const occurredAt = tx?.timestamp ?? h?.timestamp ?? null;
      const type = String(tx?.transaction_type ?? h?.transaction_type ?? "PAYMENT").toUpperCase();

      const { error } = await db.from("sumup_events").insert({
        merchant_code: m.merchant_code,
        external_id: externalId,
        transaction_code: tx?.transaction_code ?? h?.transaction_code ?? null,
        event_type: type,
        payload: scrubCard(tx ?? h),
        receipt_payload: receipt ? scrubCard(receipt) : null,
        status: "koad",
        test_mode: m.test_mode,
        occurred_at: occurredAt,
      });
      if (error) {
        if (error.code === "23505" || /duplicate/i.test(error.message)) run.duplicate_count++;
        else throw { status: 500, code: "ko_fel", message: error.message };
        continue;
      }
      run.queued_count++;
      latestTx = occurredAt ?? latestTx;

      // Namnmatchning körs redan här så granskningsvyn fylls i etapp 1.
      // Viktprefixet ("0.724 kg ") rensas bort — annars blir varje vägning ett nytt namn.
      for (const p of (tx?.products ?? []) as any[]) {
        const raw = String(p?.name ?? p?.description ?? "").trim();
        const name = parseNameWeight(raw)?.cleanName ?? raw;
        if (name) await matchProduct(db, m.merchant_code, name);
      }

      // Valutakontroll: allt utom butikens valuta parkeras med larm.
      const currency = String(tx?.currency ?? h?.currency ?? m.currency).toUpperCase();
      if (currency !== m.currency.toUpperCase()) {
        await db
          .from("sumup_events")
          .update({
            status: "fel",
            last_error: `valutaavvikelse: ${currency} mot förväntad ${m.currency}`,
          })
          .eq("merchant_code", m.merchant_code)
          .eq("external_id", externalId);
      }
    }

    run.status = "ok";
    await finishRun(db, m, run, latestTx);
    return run;
  } catch (e: any) {
    run.status = "fel";
    run.http_status = typeof e?.status === "number" ? e.status : null;
    run.error_code = e?.code ?? "okant";
    run.message = String(e?.message ?? e).slice(0, 400);
    await finishRun(db, m, run, latestTx);
    return run;
  }
}

async function finishRun(
  db: SupabaseClient,
  m: Merchant,
  run: Record<string, unknown>,
  latestTx: string | null,
) {
  await db.from("sumup_poll_runs").insert({ ...run, finished_at: new Date().toISOString() });
  const ok = run.status === "ok";
  await db
    .from("sumup_merchants")
    .update({
      last_polled_at: new Date().toISOString(),
      ...(ok ? { last_success_at: new Date().toISOString(), fail_streak: 0, last_error: null } : {}),
      ...(ok ? {} : { fail_streak: (m.fail_streak ?? 0) + 1, last_error: String(run.message ?? "") }),
      ...(latestTx ? { last_transaction_at: latestTx } : {}),
    })
    .eq("merchant_code", m.merchant_code);
}

async function pollSales(db: SupabaseClient, m: Merchant, startOverride?: string, endOverride?: string) {
  const end = endOverride ?? new Date().toISOString();
  const floor = new Date(m.sales_sync_from).getTime();
  const start = new Date(Math.max(floor, startOverride ? new Date(startOverride).getTime() : m.last_success_at ? new Date(m.last_success_at).getTime() - 30 * 60000 : floor)).toISOString();
  const run = { mode: "sales", merchant_code: m.merchant_code, started_at: new Date().toISOString(), changes_since: start, test_mode: m.test_mode,
    fetched_count: 0, search_count: 0, queued_count: 0, duplicate_count: 0, error_count: 0,
    status: "ok", http_status: 200, error_code: null as string | null, message: null as string | null };
  let latest: string | null = null;
  try {
    const key = keyFor(m);
    if (!key) throw { code: "auth", status: 400, message: `${m.api_key_env} saknas` };
    const client = new SumupClient(key);
    const hits = await client.searchSales(m.merchant_code, start, end);
    const charged = new Set((await client.searchSales(m.merchant_code, start, end, ["CHARGED_BACK"])).map(s => s.id));
    run.search_count = hits.length;
    for (const hit of hits) {
      if (new Date(hit.closed_at).getTime() < floor) continue;
      const { data: seen, error: readError } = await db.from("sumup_events").select("id,payload").eq("merchant_code", m.merchant_code).eq("external_id", hit.id).maybeSingle();
      if (readError) throw readError;
      if (seen) {
        if (charged.has(hit.id)) {
          const { error: markError } = await db.from("sumup_events").update({ payload: { ...seen.payload, _sumup_chargeback: true } }).eq("id", seen.id); if (markError) throw markError;
          const { error } = await db.from("pos_transactions").update({ sumup_chargeback: true }).eq("source", "sumup").eq("external_id", hit.id).eq("store_id", m.store_id); if (error) throw error;
        }
        run.duplicate_count++; continue;
      }
      const sale = await client.sale(m.merchant_code, hit.id);
      run.fetched_count++;
      if (new Date(sale.closed_at).getTime() < floor) continue;
      const { error } = await db.from("sumup_events").insert({ merchant_code: m.merchant_code, external_id: sale.id,
        event_type: "SALE", payload: { ...scrubCard(sale), _sumup_chargeback: charged.has(hit.id) }, occurred_at: sale.closed_at, transaction_code: saleTransactionCode(sale), status: "koad", test_mode: m.test_mode });
      if (error?.code === "23505") { run.duplicate_count++; continue; }
      if (error) throw error;
      run.queued_count++;
      if (!latest || sale.closed_at > latest) latest = sale.closed_at;
    }
  } catch (e: any) {
    run.status = "fel"; run.http_status = e.status ?? 500; run.error_code = e.code ?? "okant";
    run.message = String(e.message ?? e); run.error_count++;
  }
  await finishRun(db, m, run, latest);
  return run;
}

/* ------------------------------------------------------------------- handler */

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const db = service();

  let body: any = {};
  try {
    body = req.method === "POST" ? await req.json() : {};
  } catch (_e) {
    body = {};
  }
  const parsed = z.object({ action: z.enum(["poll", "probe", "probe_sale", "health", "dry_run_sale", "members", "payouts"]).default("poll"),
    mode: z.enum(["sales", "transactions"]).default("sales"), merchant_code: z.string().min(1).max(64).optional(),
    sale_id: z.string().min(1).max(255).optional(), transaction_id: z.string().min(1).max(255).optional(),
    start_date: z.string().datetime({ offset: true }).optional(), end_date: z.string().datetime({ offset: true }).optional(),
    sale: z.object({ currency: z.object({ code: z.string().length(3), scale: z.number().int().min(0).max(6) }), tax_mode: z.enum(["GROSS","NET","NO_TAX"]), price: z.object({ gross_amount: z.number().int(), taxes: z.array(z.object({ percentage: z.number(), tax_amount: z.number().int(), net_amount: z.number().int(), gross_amount: z.number().int() }).passthrough()).optional() }).passthrough(), items: z.array(z.object({ type: z.enum(["CATALOG","CUSTOM","FEE","DEPOSIT","GIFT_CARD"]), name: z.string().max(1024), quantity: z.number().finite(), price: z.object({ unit_amount: z.number().int(), total_gross_amount_final: z.number().int(), taxes_final: z.array(z.object({ percentage: z.number() }).passthrough()).optional() }).passthrough() }).passthrough()).max(1000), payments: z.array(z.object({ method: z.string(), amount: z.number().int(), status: z.string() }).passthrough()).max(100) }).passthrough().optional(),
    changes_since: z.string().datetime({ offset: true }).optional() }).safeParse(body);
  if (!parsed.success) return json({ error: parsed.error.flatten() }, 400);
  body = parsed.data;
  const action = body.action;
  const cronFailure = authenticateCronRequest(req);
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const serviceRequest = !!serviceKey && req.headers.get("Authorization") === `Bearer ${serviceKey}`;
  if (action !== "dry_run_sale" && (action === "probe" || action === "probe_sale" || action === "health" || (cronFailure && !serviceRequest)) && !(await requireStaff(req, db)) && !(await requireAdmin(req, db))) return json({ error: "unauthorized" }, 401);

  if (action === "payouts") {
    if (!(await requireAdmin(req, db))) return json({ error: "Endast administratör" }, 403);
    if (!body.merchant_code) return json({ error: "merchant_code krävs" }, 400);
    const scoped = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_ANON_KEY") ?? "", { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } }, auth: { persistSession: false } });
    const { error: denied } = await scoped.rpc("sumup_cashier_admin", { _merchant_code: body.merchant_code });
    if (denied) return json({ error: "Ingen åtkomst till profilen" }, 403);
    const { data: merchant } = await db.from("sumup_merchants").select("*").eq("merchant_code", body.merchant_code).maybeSingle();
    if (!merchant) return json({ error: "Okänd profil" }, 404);
    const key = keyFor(merchant); if (!key) return json({ error: "Profilnyckel saknas", http_status: 400 }, 400);
    try { return json(await syncPayouts(db, merchant, key)); } catch { return json({ error: "Utbetalningar kunde inte hämtas eller sparas" }, 502); }
  }

  if (action === "members") {
    if (!(await requireAdmin(req, db))) return json({ error: "Endast administratör" }, 403);
    if (!body.merchant_code) return json({ error: "merchant_code krävs" }, 400);
    const scoped = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_ANON_KEY") ?? "", {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } }, auth: { persistSession: false },
    });
    const { error: accessError } = await scoped.rpc("sumup_cashier_admin", { _merchant_code: body.merchant_code });
    if (accessError) return json({ error: "Ingen åtkomst till profilen" }, 403);
    const { data: merchant } = await db.from("sumup_merchants").select("*").eq("merchant_code", body.merchant_code).maybeSingle();
    if (!merchant) return json({ error: "Okänd profil" }, 404);
    const key = keyFor(merchant);
    if (!key) return json({ requires_permission: true, message: "kräver behörighet", updated: 0 });
    try {
      const result = await fetchMemberLabels(body.merchant_code, key);
      if (result.requires_permission) return json({ requires_permission: true, message: "kräver behörighet", http_status: result.http_status, updated: 0 });
      let updated = 0;
      for (const member of result.labels) {
        const { data, error } = await db.from("sumup_cashiers").update({ label: member.label, updated_at: new Date().toISOString() })
          .eq("merchant_code", body.merchant_code).eq("user_id", member.user_id).select("user_id");
        if (error) throw new Error("Kunde inte spara kassörens namn");
        updated += data?.length ?? 0;
      }
      return json({ http_status: result.http_status, updated, requires_permission: false });
    } catch { return json({ error: "Kunde inte hämta medlemsnamn" }, 502); }
  }

  if (action === "dry_run_sale") {
    if (!(await requireAdmin(req, db))) return json({ error: "Endast administratör" }, 403);
    if (!body.merchant_code || !body.sale) return json({ error: "merchant_code och sale krävs" }, 400);
    const { data: m } = await db.from("sumup_merchants").select("*").eq("merchant_code",body.merchant_code).maybeSingle();
    if (!m) return json({ error: "Okänd profil" },404);
    if (body.sale.currency.code !== m.currency) return json({ error: "valutaavvikelse" },400);
    try { return json(await dryRunSale(db,m,body.sale)); } catch(e: any) { return json({ error: e.message },400); }
  }

  if (action === "probe_sale") {
    if (!body.merchant_code || !body.sale_id) return json({ error: "merchant_code och sale_id krävs" }, 400);
    const { data: merchant } = await db.from("sumup_merchants").select("*").eq("merchant_code", body.merchant_code).maybeSingle();
    if (!merchant) return json({ error: "Okänd handlare" }, 404);
    const key = keyFor(merchant);
    if (!key) { await finishRun(db, merchant, { mode: body.mode, merchant_code: merchant.merchant_code, started_at: new Date().toISOString(), changes_since: new Date().toISOString(), test_mode: merchant.test_mode, status: "fel", error_count: 1, http_status: 400, error_code: "auth", message: `${merchant.api_key_env} saknas` }, null); return json({ error: `${merchant.api_key_env} saknas i Cloud`, http_status: 400 }, 200); }
    try {
      const sale = await new SumupClient(key).sale(body.merchant_code, body.sale_id);
      return json({ sale: scrubCard(sale), tolkning: (sale.items ?? []).map(interpretSaleItem) });
    } catch (e: any) { return json({ error: e.message, status: e.status }, e.status ?? 502); }
  }

  if (action === "probe") {
    if (!(await requireStaff(req, db)) && !(await requireAdmin(req, db))) return json({ error: "unauthorized" }, 401);
    const merchantCode = String(body?.merchant_code ?? "");
    const txId = String(body?.transaction_id ?? "");
    if (!merchantCode) return json({ error: "merchant_code krävs" }, 400);

    const { data: merchant } = await db
      .from("sumup_merchants")
      .select("*")
      .eq("merchant_code", merchantCode)
      .maybeSingle();
    if (!merchant) return json({ error: "okänd merchant_code" }, 404);
    const key = keyFor(merchant as Merchant);
    if (!key) { await finishRun(db, merchant, { mode: body.mode, merchant_code: merchant.merchant_code, started_at: new Date().toISOString(), changes_since: new Date().toISOString(), test_mode: merchant.test_mode, status: "fel", error_count: 1, http_status: 400, error_code: "auth", message: `${merchant.api_key_env} saknas` }, null); return json({ error: `${merchant.api_key_env} saknas i Cloud`, http_status: 400 }, 200); }

    const client = new SumupClient(key);
    try {
      if (!txId) { const me = await client.me(); const code = me.merchant_profile?.merchant_code ?? me.merchant_code ?? null; return json({ http_status: 200, merchant_code: code, warning: code !== merchantCode ? `nyckeln tillhör ${code}` : null }); }
      const tx = await client.transaction(merchantCode, txId);
      let receipt: unknown = null;
      try {
        receipt = await client.receipt(merchantCode, txId);
      } catch (e: any) {
        receipt = { error: e?.message ?? String(e) };
      }
      const lines = ((tx?.products ?? []) as any[]).map((p) => ({
        raw: scrubCard(p),
        tolkad_som_styck: interpretLine(p, { isWeightItem: false }),
        tolkad_som_kg: interpretLine(p, { isWeightItem: true }),
      }));
      return json({
        transaction: scrubCard(tx),
        receipt: scrubCard(receipt),
        tolkning: lines,
        summering: {
          valuta: tx?.currency ?? null,
          belopp_minor: majorToMinor(tx?.amount),
          betalsatt: normalizePayment(tx?.payment_type ?? tx?.card?.type),
          typ: tx?.transaction_type ?? null,
        },
      });
    } catch (e: any) {
      return json({ error: e?.message ?? String(e), http_status: e?.status ?? null }, 200);
    }
  }

  if (action === "health") {
    if (!(await requireStaff(req, db)) && !(await requireAdmin(req, db))) return json({ error: "unauthorized" }, 401);
    const { data: merchants } = await db.from("sumup_merchants").select("*").eq("active", true);
    const { data: runs } = await db
      .from("sumup_poll_runs")
      .select("*")
      .order("started_at", { ascending: false })
      .limit(50);
    return json({ merchants: merchants ?? [], runs: runs ?? [] });
  }

  // Schemalagd pollning (service-nyckel).
  const q = db.from("sumup_merchants").select("*").eq("active", true);
  const { data: merchants, error } = body?.merchant_code
    ? await q.eq("merchant_code", String(body.merchant_code))
    : await q;
  if (error) return json({ error: error.message }, 500);

  // changes_since kan sättas manuellt för att hämta en längre historik.
  const sinceOverride = body?.changes_since ? String(body.changes_since) : null;
  const results = [];
  for (const m of (merchants ?? []) as Merchant[]) {
    try { results.push(body.mode === "sales" ? await pollSales(db, m, body.start_date, body.end_date) : await pollMerchant(db, m, sinceOverride)); }
    catch (e: any) { results.push({ merchant_code: m.merchant_code, status: "fel", message: e.message }); }
  }
  const processing = [];
  if (body.mode === "sales" && !cronFailure) {
    for (const m of (merchants ?? []).filter((m: any) => results.some(r => r.merchant_code === m.merchant_code && r.status === "ok"))) { try { processing.push(...await processQueue(db, { merchantCode: m.merchant_code, mode: "sales", limit: 500 })); } catch(e: any) { processing.push({ merchant_code: m.merchant_code, status: "fel", message: e.message }); } }
  }
  return json({ ok: results.every(r => r.status === "ok"), merchants: results.length, results, processing });
});
