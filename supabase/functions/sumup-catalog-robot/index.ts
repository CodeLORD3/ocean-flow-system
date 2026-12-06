/**
 * SumUp S1c: roboten hämtar dagens katalogfil (GET) och rapporterar importen (POST).
 * S1e: POST ?action=snapshot tar emot SumUps egen export (id per SKU); GET slår ihop så att befintliga artiklar uppdateras.
 * Autentisering: header x-robot-token (sha256 jämförs mot sumup_robot_tokens). Ingen användarinloggning.
 */
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders as baseCors } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { analyzeSnapshot, excludedCounts, fetchSumupCatalog, fetchSumupCatalogProfiles, fetchSumupSnapshot, mergeSumupCatalog, parseSumupSnapshotCsv, readCatalogPages, sha256Hex, snapshotFreshness, sumupCatalogFilename, sumupRecordsToCsv } from "../_shared/sumupCatalog.ts";

const cors = { ...baseCors, "Access-Control-Allow-Headers": `${baseCors["Access-Control-Allow-Headers"] ?? "authorization, content-type"}, x-robot-token`, "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Expose-Headers": "Content-Disposition, X-Catalog-Rows, X-Catalog-Sha256, X-Catalog-Updates, X-Catalog-Creates, X-Catalog-Excluded-Duplicates, X-Catalog-Barcode-Collisions, X-Catalog-Images-Skipped-Webp, X-Catalog-Images-Skipped-Other, X-Catalog-Hidden, X-Catalog-Excluded-Category" };
const MAX_BODY = 5 * 1024 * 1024;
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
      const maxAgeRaw = new URL(req.url).searchParams.get("max_snapshot_age_minutes");
      const maxAge = maxAgeRaw == null ? 120 : Number(maxAgeRaw);
      if (!Number.isInteger(maxAge) || maxAge < 1 || maxAge > 10080) return json({ error: "max_snapshot_age_minutes måste vara 1–10080" }, 400);
      const snapshot = await fetchSumupSnapshot(db, profile.merchant_code);
      const fresh = snapshotFreshness(snapshot.seenAt, snapshot.rows.length, new Date(), maxAge);
      if (!fresh.ok) {
        await db.from("sumup_catalog_runs").insert({ merchant_code: profile.merchant_code, kind: "export", status: "fel", rows: 0, actor: "robot", started_at: started,
          finished_at: new Date().toISOString(), message: "snapshot_for_gammal", details: { token_id: tokenId, snapshot_at: fresh.snapshot_at, max_snapshot_age_minutes: maxAge } });
        return json({ error: "snapshot_for_gammal", snapshot_at: fresh.snapshot_at }, 409);
      }
      const catalog = await fetchSumupCatalog(db, profile);
      const { records, stats } = mergeSumupCatalog(catalog.rows, snapshot.rows, catalog.knownSkus);
      const csv = sumupRecordsToCsv(records);
      const sha = await sha256Hex(csv);
      const filename = sumupCatalogFilename(profile, catalog.date);
      const { error } = await db.from("sumup_catalog_runs").insert({ merchant_code: profile.merchant_code, kind: "export", status: "ok", rows: records.length,
        excluded: excludedCounts(catalog.excluded), file_sha256: sha, actor: "robot", started_at: started, finished_at: new Date().toISOString(),
        message: catalog.listName ? null : "Ingen aktiv prislista", details: { filename, token_id: tokenId, list: catalog.listName, snapshot_at: snapshot.seenAt,
          updates: stats.updates, creates: stats.creates, excluded_duplicates: stats.excluded_duplicates, barcode_collisions: stats.barcode_collisions, images_skipped_webp: stats.images_skipped_webp, images_skipped_other: stats.images_skipped_other, hidden: stats.hidden, excluded_category: excludedCounts(catalog.excluded).kategori_ej_kassa } });
      if (error) throw error;
      return new Response(csv, { headers: { ...cors, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"`,
        "X-Catalog-Rows": String(records.length), "X-Catalog-Sha256": sha, "X-Catalog-Updates": String(stats.updates), "X-Catalog-Creates": String(stats.creates),
        "X-Catalog-Excluded-Duplicates": String(stats.excluded_duplicates.length), "X-Catalog-Barcode-Collisions": String(stats.barcode_collisions.length), "X-Catalog-Images-Skipped-Webp": String(stats.images_skipped_webp), "X-Catalog-Images-Skipped-Other": String(stats.images_skipped_other), "X-Catalog-Hidden": String(stats.hidden), "X-Catalog-Excluded-Category": String(excludedCounts(catalog.excluded).kategori_ej_kassa) } });
    }
    if (req.method === "POST" && new URL(req.url).searchParams.get("action") === "snapshot") {
      const code = Code.safeParse(new URL(req.url).searchParams.get("merchant_code"));
      if (!code.success) return json({ error: "merchant_code krävs" }, 400);
      const tokenId = await verify(db, req, code.data);
      if (!tokenId) return json({ error: "Ogiltig nyckel" }, 401);
      if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return json({ error: "Filen är större än 5 MB" }, 413);
      const type = req.headers.get("content-type") ?? "";
      let text: string;
      if (type.includes("multipart/form-data")) {
        const file = (await req.formData()).get("file");
        if (!(file instanceof File)) return json({ error: "Fältet file saknas" }, 400);
        if (file.size > MAX_BODY) return json({ error: "Filen är större än 5 MB" }, 413);
        text = await file.text();
      } else {
        const buf = await req.arrayBuffer();
        if (buf.byteLength > MAX_BODY) return json({ error: "Filen är större än 5 MB" }, 413);
        text = new TextDecoder("utf-8").decode(buf);
      }
      const sha = await sha256Hex(text);
      const now = new Date().toISOString();
      const parsed = parseSumupSnapshotCsv(text);
      if (!parsed.ok) {
        await db.from("sumup_catalog_runs").insert({ merchant_code: code.data, kind: "snapshot", status: "fel", rows: 0, file_sha256: sha, actor: "robot", started_at: now,
          finished_at: now, message: parsed.error.slice(0, 2000), details: { header_ok: false, missing: parsed.missing, token_id: tokenId } });
        return json({ ok: false, error: parsed.error, missing: parsed.missing }, 400);
      }
      const products = await readCatalogPages<{ sku: string | null }>((a, b) => db.from("products").select("sku").eq("active", true).not("sku", "is", null).order("id").range(a, b));
      const a = analyzeSnapshot(parsed.rows, products.map(p => p.sku ?? ""));
      const details = { ...a, header_ok: true, token_id: tokenId };
      const { data, error } = await db.rpc("sumup_catalog_snapshot_replace", { _merchant_code: code.data, _rows: parsed.rows, _details: details, _file_sha256: sha, _actor: "robot" });
      if (error) throw error;
      const res = data as { snapshot_id: string; run_id: string };
      return json({ ok: true, snapshot_id: res.snapshot_id, rows: a.rows, with_sku: a.with_sku, without_sku: a.without_sku, duplicate_skus: a.duplicate_skus,
        duplicate_barcodes: a.duplicate_barcodes, unknown_skus_count: a.unknown_skus_count, run_id: res.run_id });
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
