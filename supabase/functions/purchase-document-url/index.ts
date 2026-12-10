import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';

const bodySchema = z.object({ reportId: z.string().uuid() }).strict();
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return reply({ error: 'Metoden stöds inte.' }, 405);
  try {
    const url = Deno.env.get('SUPABASE_URL');
    const anon = Deno.env.get('SUPABASE_ANON_KEY');
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !anon || !service) return reply({ error: 'Dokumenttjänsten är inte tillgänglig.' }, 500);
    const authorization = req.headers.get('Authorization');
    if (!authorization?.startsWith('Bearer ')) return reply({ error: 'Logga in för att öppna dokumentet.' }, 401);
    const caller = createClient(url, anon, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } });
    const { data: claims, error: authError } = await caller.auth.getClaims(authorization.slice(7));
    if (authError || !claims?.claims?.sub) return reply({ error: 'Din inloggning har gått ut. Logga in igen.' }, 401);
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return reply({ error: 'Ogiltig rapport.' }, 400);
    // Use the caller's existing purchase_reports RLS, never service-role report lookup.
    const { data: report, error } = await caller.from('purchase_reports').select('file_url').eq('id', parsed.data.reportId).maybeSingle();
    if (error || !report) return reply({ error: 'Rapporten saknas eller du har inte åtkomst till den.' }, 403);
    if (!report.file_url) return reply({ error: 'Rapporten har inget originaldokument.' }, 404);
    const source = new URL(report.file_url, url);
    const match = source.pathname.match(/^\/storage\/v1\/object\/(?:public|sign)\/(leverantorsdokument|purchase-documents)\/(.+)$/);
    if (source.origin !== new URL(url).origin || !match) return reply({ error: 'Rapportens dokumentadress stöds inte.' }, 400);
    const path = decodeURIComponent(match[2]);
    if (path.split('/').some((part) => part === '..' || part === '.')) return reply({ error: 'Ogiltig dokumentadress.' }, 400);
    const admin = createClient(url, service, { auth: { persistSession: false } });
    const { data: signed, error: signError } = await admin.storage.from(match[1]).createSignedUrl(path, 300);
    if (signError || !signed?.signedUrl) return reply({ error: 'Originaldokumentet kunde inte hämtas. Försök igen.' }, 502);
    return reply({ url: signed.signedUrl });
  } catch {
    return reply({ error: 'Dokumentet kunde inte öppnas. Försök igen.' }, 500);
  }
});
