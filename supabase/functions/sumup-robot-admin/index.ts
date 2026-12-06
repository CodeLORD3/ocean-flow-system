/**
 * SumUp S1c: admin skapar och återkallar robotnycklar för katalogimporten.
 * Klartextnyckeln returneras exakt en gång; databasen får bara sha256-hashen.
 */
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { sha256Hex } from "../_shared/sumupCatalog.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), label: z.string().trim().min(1).max(120), merchant_code: z.string().regex(/^[A-Z0-9]{1,64}$/).nullable().optional() }),
  z.object({ action: z.literal("revoke"), id: z.string().uuid() }),
]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Endast POST" }, 405);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: auth } = token ? await db.auth.getUser(token) : { data: { user: null } };
  if (!auth.user) return json({ error: "Logga in" }, 401);
  const [a, p] = await Promise.all([db.rpc("has_role", { _user_id: auth.user.id, _role: "admin" }), db.rpc("is_platform_admin", { _user_id: auth.user.id })]);
  if (a.data !== true && p.data !== true) return json({ error: "Endast administratör" }, 403);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
  const body = parsed.data;
  if (body.action === "revoke") {
    const { data, error } = await db.rpc("sumup_robot_token_revoke", { _id: body.id });
    if (error) return json({ error: error.message }, 500);
    return json({ revoked: data === true });
  }
  if (body.merchant_code) {
    const { data: m } = await db.from("sumup_merchants").select("merchant_code").eq("merchant_code", body.merchant_code).maybeSingle();
    if (!m) return json({ error: "Okänd profil" }, 400);
  }
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const plain = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const { data: id, error } = await db.rpc("sumup_robot_token_create", { _label: body.label, _merchant_code: body.merchant_code ?? null, _token_hash: await sha256Hex(plain), _created_by: auth.user.id });
  if (error) return json({ error: error.message }, 500);
  return json({ id, token: plain });
});
