// Morgonrutin för inköp: attest av tolkade följesedlar, bekräftelse och
// bokföring till Inköpslagret, och Butikspris ur dagspris. Körs av pg_cron
// 08:20 svensk tid (06:20 och 07:20 UTC, timmen kontrolleras här) eller av admin.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { authenticateCronRequest } from '../_shared/cron-auth.ts';
import { fetchButikspris } from '../_shared/pricing/butiksprisData.ts';
import { canPublishButikspris } from '../_shared/pricing/butikspris.ts';
import { approveDeliveryNote, type SupplierDocument } from '../_shared/purchasing/deliveryNote.ts';
import { buildSupplierIndex, lookupSupplier } from '../_shared/purchasing/foljesedelMatch.ts';
import { buildPostingPlan, postingPayload } from '../_shared/purchasing/postingPlan.ts';
import { morningSkipReason, morningStatus, morningStaleCutoff, stockholmHour } from '../_shared/purchasing/morningRoutine.ts';

const bodySchema = z.object({ action: z.enum(['daily', 'run', 'preview']) }).strict();
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const errText = (e: unknown) =>
  e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as any).message) : String(e);

async function pages<T>(read: (a: number, b: number) => PromiseLike<{ data: T[] | null; error: any }>): Promise<T[]> {
  const out: T[] = [];
  for (let a = 0; ; a += 1000) {
    const { data, error } = await read(a, a + 999);
    if (error) throw error;
    out.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) return out;
  }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: 'POST krävs.' }, 405);
  const isCron = authenticateCronRequest(request) === null;
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const client = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let actor: string | null = null;
  if (!isCron) {
    const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) return json({ error: 'Logga in.' }, 401);
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) return json({ error: 'Logga in.' }, 401);
    const { data: admin, error: roleError } = await client.rpc('has_role', { _user_id: data.user.id, _role: 'admin' });
    if (roleError || admin !== true) return json({ error: 'Endast administratör.' }, 403);
    actor = data.user.id;
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: parsed.error.flatten() }, 400);
  const action = parsed.data.action;
  if (!isCron && action === 'daily') return json({ error: 'Använd run eller preview.' }, 400);
  // Två UTC-tider i schemat; bara den som motsvarar 08 svensk tid kör.
  if (action === 'daily' && stockholmHour() !== 8) return json({ skipped: 'Inte 08:20 svensk tid' });
  const preview = action === 'preview';

  let runId: string | null = null;
  if (!preview) {
    const { error: staleError } = await client.from('inkop_morgonrutin_runs')
      .update({ status: 'fel', error: 'Avbruten (resursgräns eller timeout)', message: 'Körningen avbröts', finished_at: new Date().toISOString() })
      .eq('message', 'Körningen pågår').lt('started_at', morningStaleCutoff());
    if (staleError) return json({ error: staleError.message }, 500);
    const { data, error } = await client.from('inkop_morgonrutin_runs')
      .insert({ trigger: isCron ? (action === 'run' ? 'server' : 'schema') : 'admin', message: 'Körningen pågår' }).select('id').single();
    if (error) return json({ error: error.message }, 500);
    runId = data.id;
  }

  const hoppade: { file_name: string | null; orsak: string }[] = [];
  const behoverAtgard: { file_name: string | null; orsak: string }[] = [];
  const ejBokforda: { file_name: string | null; orsak: string }[] = [];
  const attestPlan: { file_name: string | null; leverantor: string | null }[] = [];
  const bokforPlan: { file_name: string | null; partier: number }[] = [];
  let attesterade = 0, bokforda = 0, partier = 0, errors = 0;
  let butikspris: Record<string, unknown> | null = null;

  try {
    const [products, suppliers, sizeGrades] = await Promise.all([
      pages<any>((a, b) => client.from('products').select('id,name,sku,unit,fao_code,latin_name,species_group,shelf_life_days,weight_per_piece,nominal_weight_kg,purchasable,active,size_grade_id').eq('active', true).order('name').order('id').range(a, b)),
      pages<any>((a, b) => client.from('suppliers').select('id, name, currency').order('name').order('id').range(a, b)),
      pages<any>((a, b) => client.from('size_grades').select('id,species_group,grade_no,min_count_per_kg,max_count_per_kg,active').order('species_group').order('grade_no').order('id').range(a, b)),
    ]);
    const supplierById = new Map(suppliers.map((s) => [s.id, s]));
    const supplierIndex = buildSupplierIndex(suppliers);

    // Steg 1: attest av tolkade följesedlar (fakturor och påminnelser rörs inte).
    const docs = await pages<{ id: string }>((a, b) => client.from('supplier_documents').select('id')
      .eq('status', 'utkast').eq('parse_status', 'tolkad').eq('doc_type', 'foljesedel')
      .order('created_at').order('id').range(a, b));
    const fileUrl = (path: string) => client.storage.from('leverantorsdokument').getPublicUrl(path).data.publicUrl;
    for (const entry of docs) {
      const { data: docData, error: docError } = await client.from('supplier_documents')
        .select('id,storage_path,file_name,file_hash,doc_type,supplier_id,legal_entity_id,document_number,document_date,delivery_date,total_ex_vat,parsed,parse_status,status,purchase_report_id')
        .eq('id', entry.id).eq('status', 'utkast').maybeSingle();
      if (docError) throw docError;
      if (!docData) continue;
      const doc = docData as SupplierDocument;
      const header = (doc.parsed?.document ?? {}) as Record<string, unknown>;
      const supplierId = doc.supplier_id ??
        (header.supplier_name ? lookupSupplier(supplierIndex, String(header.supplier_name))?.id ?? null : null);
      if (!supplierId) {
        const orsak = 'Leverantören kunde inte hittas i leverantörsregistret';
        behoverAtgard.push({ file_name: doc.file_name, orsak });
        if (!preview) {
          const { error } = await client.from('supplier_documents').update({ status: 'behover_atgard', reject_reason: orsak }).eq('id', doc.id);
          if (error) errors++;
        }
        continue;
      }
      if (preview) { attestPlan.push({ file_name: doc.file_name, leverantor: supplierById.get(supplierId)?.name ?? null }); continue; }
      try {
        await approveDeliveryNote(client, doc, { products, suppliers, sizeGrades }, fileUrl);
        attesterade++;
      } catch (e) {
        const orsak = errText(e) || 'Okänt fel vid attest.';
        behoverAtgard.push({ file_name: doc.file_name, orsak });
        // Dubblettspärren har redan satt status dubblett; annat fel blir Behöver åtgärd.
        const { data: cur } = await client.from('supplier_documents').select('status').eq('id', doc.id).maybeSingle();
        if (cur?.status !== 'dubblett') {
          const { error } = await client.from('supplier_documents').update({ status: 'behover_atgard', reject_reason: orsak }).eq('id', doc.id);
          if (error) errors++;
        }
      }
    }

    // Steg 2: bekräfta och bokför till Inköpslagret, allt eller inget per rapport.
    const reports = await pages<any>((a, b) => client.from('purchase_reports')
      .select('id, file_name, supplier_id, supplier_name_raw, source_currency, document_number, document_date, report_date, legal_entity_id, posted_at')
      .eq('status', 'Klar').is('archived_at', null).order('created_at').order('id').range(a, b));
    let inkopslager: string | null = null;
    if (reports.length) {
      const { data: locs, error } = await client.from('storage_locations').select('id')
        .eq('location_type', 'inkopslager').eq('active', true).is('parent_location_id', null);
      if (error) throw error;
      if ((locs ?? []).length !== 1) throw new Error('Inköpslagret kunde inte avgöras entydigt.');
      const location = locs?.[0];
      if (!location) throw new Error('Inköpslagret saknas.');
      inkopslager = location.id;
    }
    const { data: entities } = await client.from('legal_entities').select('legal_entity_id, currency');
    const entityCurrency = new Map((entities ?? []).map((e: any) => [e.legal_entity_id, e.currency]));
    for (const r of reports) {
      const sup = r.supplier_id ? supplierById.get(r.supplier_id) : null;
      const skip = morningSkipReason({
        file_name: r.file_name, supplier_name: sup?.name ?? null, supplier_name_raw: r.supplier_name_raw,
        supplier_currency: sup?.currency ?? null, source_currency: r.source_currency,
        entity_currency: r.legal_entity_id ? entityCurrency.get(r.legal_entity_id) ?? 'SEK' : 'SEK',
      });
      if (skip) { hoppade.push({ file_name: r.file_name, orsak: skip }); continue; }
      try {
        const lines = await pages<any>((a, b) => client.from('purchase_report_lines').select('id,product_id,product_name,quantity,unit,unit_price,line_total,ordered_quantity,lot_numbers,batch_quantities,kolli,best_before,catch_area,catch_date_from,fishing_gear,vessel_name,presentation,species_fao_code,latin_name,zero_price_confirmed').eq('report_id', r.id).order('id').range(a, b));
        const total = lines.reduce((s, l) => s + (Number(l.line_total) || 0), 0);
        const plan = buildPostingPlan(lines, {
          products, documentNumber: r.document_number, documentDate: r.document_date, reportDate: r.report_date,
        });
        if (preview) {
          if (plan.blockers.length || !plan.lots.length) ejBokforda.push({ file_name: r.file_name, orsak: plan.blockers.join('; ') || 'Inga rader att bokföra' });
          else bokforPlan.push({ file_name: r.file_name, partier: plan.lots.length });
          continue;
        }
        // Samma uppdatering som Bekräfta inköp i Inköpsrapportering (SEK, ingen växelkurs).
        const { error: upErr } = await client.from('purchase_reports').update({ status: 'Godkänd', total_amount: total }).eq('id', r.id);
        if (upErr) throw upErr;
        if (plan.blockers.length || !plan.lots.length) {
          ejBokforda.push({ file_name: r.file_name, orsak: plan.blockers.join('; ') || 'Inga rader att bokföra' });
          continue;
        }
        const { data: lotIds, error: postErr } = await client.rpc('post_purchase_report', {
          p_report_id: r.id, p_location_id: inkopslager, p_lots: postingPayload(plan),
        });
        if (postErr) throw postErr;
        bokforda++;
        partier += (lotIds as string[] | null)?.length ?? plan.lots.length;
      } catch (e) {
        errors++;
        ejBokforda.push({ file_name: r.file_name, orsak: `Fel: ${errText(e)}` });
      }
    }

    // Steg 3: Butikspris ur dagspris, som Kör nu, oberoende av inställningen.
    const built = await fetchButikspris(client);
    const selected = built.rows.filter((row) => canPublishButikspris(row, false, true)).map((row) => ({ ...row, confirmed: false }));
    const stops = built.rows.filter((row) => row.status === 'stopp').length;
    butikspris = { publicerade: selected.length, hoppade: built.rows.length - selected.length, stopp: stops, kategori_ej_kassa: built.kategori_ej_kassa };
    if (!preview) {
      const started = new Date().toISOString();
      const { data: log, error: logErr } = await client.from('price_publish_log')
        .insert({ target: 'kassa', status: 'kör', request: { kind: 'butikspris_run', started_at: started, actor, trigger: 'morgonrutin' } })
        .select('id').single();
      if (logErr) throw logErr;
      try {
        let result: unknown = { published: 0 };
        if (selected.length) {
          const { data, error } = await client.rpc('butikspris_publish_morgonrutin', { p_price_list_id: built.priceListId, p_rows: selected });
          if (error) throw error;
          result = data;
        }
        await client.from('price_publish_log').update({
          status: 'ok', response: result,
          request: { kind: 'butikspris_run', trigger: 'morgonrutin', actor, started_at: started, finished_at: new Date().toISOString(), published: selected.length, skipped_count: built.rows.length - selected.length, stops, kategori_ej_kassa: built.kategori_ej_kassa },
        }).eq('id', log.id);
      } catch (e) {
        errors++;
        butikspris = { ...butikspris, publicerade: 0, fel: errText(e) };
        await client.from('price_publish_log').update({ status: 'fel', error: errText(e) }).eq('id', log.id);
      }
    }

    const summary = { attesterade, bokforda, partier, hoppade: [...hoppade, ...ejBokforda.map((x) => ({ ...x, orsak: `Bekräftad men inte bokförd: ${x.orsak}` }))], behover_atgard: behoverAtgard, butikspris };
    if (preview) {
      return json({ preview: true, attestera: attestPlan, behover_atgard: behoverAtgard, bokfor: bokforPlan, ej_bokforbara: ejBokforda, hoppade, butikspris });
    }
    const done = attesterade + bokforda + Number((butikspris as any)?.publicerade ?? 0);
    const message = `Attesterade ${attesterade}, bokförda ${bokforda} (${partier} partier), hoppade ${summary.hoppade.length}, behöver åtgärd ${behoverAtgard.length}, Butikspris publicerade ${(butikspris as any)?.publicerade ?? 0}`;
    await client.from('inkop_morgonrutin_runs').update({
      ...summary, status: morningStatus(errors, done), finished_at: new Date().toISOString(), message,
    }).eq('id', runId);
    return json({ run_id: runId, status: morningStatus(errors, done), ...summary });
  } catch (e) {
    const error = errText(e);
    if (runId) {
      await client.from('inkop_morgonrutin_runs').update({
        status: attesterade + bokforda > 0 ? 'delvis' : 'fel', finished_at: new Date().toISOString(),
        attesterade, bokforda, partier, hoppade, behover_atgard: behoverAtgard, butikspris, error, message: 'Körningen avbröts',
      }).eq('id', runId);
    }
    return json({ error }, preview ? 400 : 500);
  }
});
