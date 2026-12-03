// Mejlar rapportmottagarna när filer i HACCP:s "Journaler och bilagor" läggs till, ändras eller tas bort.
// Körs varje timme; jämför lagringen mot haccp_dokument_logg. Första körningen sparar bara nuläget.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { sendSmtp } from "../_shared/smtp.ts";

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const sv = (d: string | Date) => new Date(d).toLocaleString("sv-SE", { timeZone: "Europe/Stockholm", dateStyle: "short", timeStyle: "short" });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const fail = authenticateCronRequest(req);
  if (fail) return fail;
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const { data: files, error } = await db.rpc("haccp_dokument_lista");
  if (error) return json({ error: error.message }, 500);
  const { data: logg, error: lErr } = await db.from("haccp_dokument_logg").select("*");
  if (lErr) return json({ error: lErr.message }, 500);
  const forstaKorning = (logg ?? []).length === 0;
  const byPath = new Map((logg ?? []).map((r: any) => [r.sokvag, r]));
  const now = new Date().toISOString();
  type Change = { store_id: string; filnamn: string; typ: string; tid: string };
  const changes: Change[] = [];
  const upserts: any[] = [];
  const seen = new Set<string>();

  for (const f of (files ?? []) as any[]) {
    seen.add(f.sokvag);
    const [store_id, ...rest] = f.sokvag.split("/");
    const filnamn = rest.join("/");
    const old = byPath.get(f.sokvag);
    let typ: string | null = null;
    if (!old || old.borttagen_at) typ = "Tillagd";
    else if (old.version !== f.version) typ = "Ändrad";
    if (typ || !old) {
      upserts.push({ sokvag: f.sokvag, store_id, filnamn, version: f.version, andrad_at: f.andrad_at, borttagen_at: null, notifierad_at: forstaKorning ? null : now });
      if (typ && !forstaKorning) changes.push({ store_id, filnamn, typ, tid: f.andrad_at ?? now });
    }
  }
  for (const r of (logg ?? []) as any[]) {
    if (!seen.has(r.sokvag) && !r.borttagen_at) {
      upserts.push({ ...r, borttagen_at: now, notifierad_at: now });
      changes.push({ store_id: r.store_id, filnamn: r.filnamn, typ: "Borttagen", tid: now });
    }
  }

  let status = forstaKorning ? "nulage_sparat" : changes.length ? "skickad" : "inga_andringar";
  if (changes.length) {
    const { data: st } = await db.from("report_email_settings").select("smtp_host,smtp_port,smtp_user,sender_name,recipients").eq("id", true).maybeSingle();
    const password = Deno.env.get("LOOPIA_SMTP_PASSWORD");
    const recipients: string[] = (st as any)?.recipients ?? [];
    if (!password || !st?.smtp_host || !st?.smtp_user || !recipients.length) {
      console.error("HACCP-notis ej skickad: e-post eller mottagare saknas");
      return json({ status: "ej_skickad", andringar: changes.length }); // loggen uppdateras inte, så nästa körning försöker igen
    }
    const ids = [...new Set(changes.map((c) => c.store_id))];
    const { data: stores } = await db.from("stores").select("id,name").in("id", ids);
    const namn = new Map((stores ?? []).map((s: any) => [String(s.id), s.name]));
    const rows = changes.map((c) => `<tr><td style="padding:4px 8px">${esc(namn.get(c.store_id) ?? c.store_id)}</td><td style="padding:4px 8px">${esc(c.filnamn)}</td><td style="padding:4px 8px">${c.typ}</td><td style="padding:4px 8px">${sv(c.tid)}</td></tr>`).join("");
    const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#1f2a30"><h2 style="color:#1f4d6b">HACCP: journaler och bilagor har ändrats</h2><table style="border-collapse:collapse"><tr style="text-align:left"><th style="padding:4px 8px">Butik</th><th style="padding:4px 8px">Fil</th><th style="padding:4px 8px">Händelse</th><th style="padding:4px 8px">Tid</th></tr>${rows}</table><p>Filerna finns på HACCP-sidan i Makrilltrade under Journaler och bilagor.</p></div>`;
    const b64 = (s: string) => { const by = new TextEncoder().encode(s); let o = ""; for (let i = 0; i < by.length; i += 8192) o += String.fromCharCode(...by.subarray(i, i + 8192)); return btoa(o); };
    const hdr = (v: string) => (/^[\x00-\x7F]*$/.test(v) ? v : `=?UTF-8?B?${b64(v)}?=`);
    const mime = [
      `From: ${hdr(st.sender_name ?? "Makrill Trade")} <${st.smtp_user}>`, `To: ${recipients.join(", ")}`,
      `Subject: ${hdr(`HACCP: ${changes.length} ändring${changes.length === 1 ? "" : "ar"} i journaler och bilagor`)}`,
      `Date: ${new Date().toUTCString().replace("GMT", "+0000")}`, `Message-ID: <${crypto.randomUUID()}@fiskskaldjur.se>`,
      "MIME-Version: 1.0", 'Content-Type: text/html; charset="UTF-8"', "Content-Transfer-Encoding: base64", "",
      b64(html).replace(/.{76}/g, "$&\r\n"),
    ].join("\r\n");
    try {
      await sendSmtp({ host: st.smtp_host, port: Number(st.smtp_port ?? 465), user: st.smtp_user, password, from: st.smtp_user, to: recipients, data: mime });
    } catch (e) {
      console.error("HACCP-notis SMTP-fel:", String((e as Error)?.message ?? e).split(password).join("***"));
      return json({ status: "fel" }, 500);
    }
  }
  if (upserts.length) {
    const { error: uErr } = await db.from("haccp_dokument_logg").upsert(upserts, { onConflict: "sokvag" });
    if (uErr) return json({ error: uErr.message, status }, 500);
  }
  return json({ status, andringar: changes.length });
});
