/**
 * SumUp S1c: roboten hämtar dagens katalogfil (GET) och rapporterar importen (POST).
 * Autentisering: header x-robot-token (sha256 jämförs mot sumup_robot_tokens). Ingen användarinloggning.
 */
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders as baseCors } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { buildSumupImportCsv, excludedCounts, fetchSumupCatalog, fetchSumupCatalogProfiles, sha256Hex, sumupCatalogFilename } from "../_shared/sumupCatalog.ts";

const cors = { ...baseCors, "Access-Control-Allow-Headers": `${baseCors["Access-Control-Allow-Headers"] ?? "authorization, content-type"}, x-robot-token`, "Access-Control-Expose-Headers": "Content-Disposition" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const Code = z.string().regex(/^[A-Z0-9]{1,64}$/);
const Report = z.object({
  merchant_code: Code, status: z.enum(["ok", "fel"]),
  rows_sent: z.number().int().min(0).max(100000), created: z.number().int().min(0).max(100000), updated: z.number().int().min(0).max(100000), failed: z.number().int().min(0).max(100000),
  message: z.string().max(2048).optional().nullable(), file_sha256: z.string().regex(/^[0-9a-f]{64}$/).optional().nullable(),
  screenshot_url: z.string().url().max(2048).refine(u => u.startsWith("https://"), "https krävs").optional().nullable(),
}).strict();

async function verify(db: SupabaseClient, req: Request, merchantCode: string) {
  const token = req.headers.get("x-robot-token")?.trim();
  if (!token || token.length > 200) return null;
  const { data } = await db.from("sumup_robot_tokens").select("id,merchant_code").eq("token_hash", await sha256Hex(token)).is("revoked_at", null).maybeSingle();
  if (!data || (data.merchant_code && data.merchant_code !== merchantCode)) return null;
  await db.from("sumup_robot_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", data.id);
  return data.id as string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  try {
    if (req.method === "GET") {
      const code = Code.safeParse(new URL(req.url).searchParams.get("merchant_code"));
      if (!code.success) return json({ error: "merchant_code krävs" }, 400);
      const tokenId = await verify(db, req, code.data);
      if (!tokenId) return json({ error: "Ogiltig nyckel" }, 401);
      const started = new Date().toISOString();
      const profile = (await fetchSumupCatalogProfiles(db)).find(p => p.merchant_code === code.data);
      if (!profile) return json({ error: "Okänd profil" }, 404);
      const catalog = await fetchSumupCatalog(db, profile);
      const csv = buildSumupImportCsv(catalog.rows, profile);
      const sha = await sha256Hex(csv);
      const filename = sumupCatalogFilename(profile, catalog.date);
      const { error } = await db.from("sumup_catalog_runs").insert({ merchant_code: profile.merchant_code, kind: "export", status: "ok", rows: catalog.rows.length,
        excluded: excludedCounts(catalog.excluded), file_sha256: sha, actor: "robot", started_at: started, finished_at: new Date().toISOString(),
        message: catalog.listName ? null : "Ingen aktiv prislista", details: { filename, token_id: tokenId, list: catalog.listName } });
      if (error) throw error;
      return new Response(csv, { headers: { ...cors, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"`, "X-Catalog-Rows": String(catalog.rows.length), "X-Catalog-Sha256": sha } });
    }
    if (req.method === "POST") {
      const parsed = Report.safeParse(await req.json().catch(() => null));
      if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
      const r = parsed.data;
      const tokenId = await verify(db, req, r.merchant_code);
      if (!tokenId) return json({ error: "Ogiltig nyckel" }, 401);
      const now = new Date().toISOString();
      const { data, error } = await db.from("sumup_catalog_runs").insert({ merchant_code: r.merchant_code, kind: "import", status: r.status, rows: r.rows_sent,
        file_sha256: r.file_sha256 ?? null, actor: "robot", started_at: now, finished_at: now, message: r.message ?? null,
        details: { created: r.created, updated: r.updated, failed: r.failed, rows_sent: r.rows_sent, screenshot_url: r.screenshot_url ?? null, token_id: tokenId } }).select("id").single();
      if (error) throw error;
      const { error: mErr } = await db.from("sumup_merchants").update({ last_catalog_import_at: now, last_catalog_import_status: r.status }).eq("merchant_code", r.merchant_code);
      if (mErr) throw mErr;
      return json({ id: data.id });
    }
    return json({ error: "Endast GET eller POST" }, 405);
  } catch (e) {
    console.error("sumup-catalog-robot", e instanceof Error ? e.message : e);
    return json({ error: "Internt fel" }, 500);
  }
});
