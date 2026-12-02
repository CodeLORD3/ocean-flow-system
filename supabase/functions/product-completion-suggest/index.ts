/**
 * product-completion-suggest — AI-förslag till attestlistan Produktkomplettering.
 * Endast administratörer. Sparar bara FÖRSLAG (aldrig produktvärden) och aldrig
 * för allergener; en människa godkänner varje förslag i appen.
 */
import { createClient } from "npm:@supabase/supabase-js@2";
import { GatewayError, streamResponse } from "npm:@lovable.dev/ai-gateway@0.1.21";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const SYSTEM = `Du föreslår produktuppgifter för en svensk fiskgrossist. Svara med JSON {"items":[{"id":"","value":"","note":""}]}.
Fält: latin_name = vetenskapligt artnamn; species_group = kort svensk artnyckel i gemener utan åäö (t.ex. torsk, lax, havskrafta); fao_code = FAO ASFIS 3-alfa (versaler); hs_code = tulltaxa KN 8 siffror.
Ge bara förslag när produktnamnet entydigt anger art eller varuslag; annars utelämna raden. Gissa aldrig.`;
const FIELDS = ["latin_name", "species_group", "fao_code", "hs_code"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = Deno.env.get("SUPABASE_URL")!;
  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: isAdmin, error: adminErr } = await userClient.rpc("_pc_admin");
  if (adminErr || !isAdmin) return json({ error: "Endast administratör" }, 403);
  const body = await req.json().catch(() => ({}));
  const field = FIELDS.includes(body.field) ? body.field : null;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  let q = admin.from("product_completion_queue").select("id,field,product_id").eq("status", "öppen").is("suggestion", null).in("field", field ? [field] : FIELDS).limit(60);
  if (body.category) {
    const { data: ids } = await admin.from("products").select("id").eq("category", body.category).eq("active", true);
    q = q.in("product_id", (ids ?? []).map((r) => r.id));
  }
  const { data: rows, error } = await q;
  if (error) return json({ error: error.message }, 500);
  if (!rows?.length) return json({ count: 0 });
  const { data: prods } = await admin.from("products").select("id,name,category,species_group,latin_name").in("id", [...new Set(rows.map((r) => r.product_id))]);
  const byId = new Map((prods ?? []).map((p) => [p.id, p]));
  const items = rows.map((r) => ({ id: r.id, field: r.field, product: byId.get(r.product_id) }));
  let text = "";
  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      text: { format: { type: "json_schema", name: "forslag", strict: true, schema: {
        type: "object", additionalProperties: false, required: ["items"],
        properties: { items: { type: "array", items: { type: "object", additionalProperties: false, required: ["id", "value", "note"],
          properties: { id: { type: "string" }, value: { type: "string" }, note: { type: "string" } } } } } } } },
      input: [
        { role: "system", content: SYSTEM },
        { role: "user", content: JSON.stringify(items) },
      ],
    });
    for await (const ev of stream) if (ev.type === "response.output_text.delta") text += ev.delta;
  } catch (e) {
    if (e instanceof GatewayError) {
      if (e.httpStatus === 429) return json({ error: "AI-tjänsten är överbelastad, försök igen om en stund." }, 429);
      if (e.httpStatus === 402) return json({ error: "AI-krediterna är slut." }, 402);
      return json({ error: `AI misslyckades (${e.code})` }, 502);
    }
    throw e;
  }
  let parsed: { items?: { id: string; value: string; note?: string }[] } = {};
  try { parsed = JSON.parse(text || "{}"); } catch { return json({ error: "Oläsbart AI-svar" }, 502); }
  const valid = new Set(rows.map((r) => r.id));
  let count = 0;
  for (const it of parsed.items ?? []) {
    if (!valid.has(it.id) || typeof it.value !== "string" || !it.value.trim()) continue;
    const row = rows.find((r) => r.id === it.id)!;
    let v = it.value.trim();
    if (row.field === "fao_code") { v = v.toUpperCase(); if (!/^[A-Z]{3}$/.test(v)) continue; }
    if (row.field === "hs_code") { v = v.replace(/\D/g, ""); if (v.length < 6) continue; }
    const { error: e } = await admin.rpc("_pc_set_suggestion", { p_id: it.id, p_value: v, p_source: "AI", p_note: (it.note ?? "").slice(0, 300) });
    if (!e) count++;
  }
  return json({ count });
});
