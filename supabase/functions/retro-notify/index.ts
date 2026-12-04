// Mejlar godkännarna (retro_approvers) när en efterjustering för utbetald lön väntar på attest.
// Anropas av databastrigger med bara {id}; läser om raden och skickar högst en gång (email_sent_at).
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { sendSmtp } from "../_shared/smtp.ts";

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const tid = (d: string) => new Date(d).toLocaleTimeString("sv-SE", { timeZone: "Europe/Stockholm", hour: "2-digit", minute: "2-digit" });
const LBL: Record<string, string> = { in: "In", ut: "Ut", rast_in: "Rast", rast_ut: "Rast slut" };
const times = (e: unknown) => ((e as { type: string; at: string }[]) ?? []).map((x) => `${LBL[x.type] ?? x.type} ${tid(x.at)}`).join(" · ") || "Ingen stämpling";
const sign = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toLocaleString("sv-SE", { maximumFractionDigits: 2 });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  let id = "";
  try { id = String((await req.json())?.id ?? ""); } catch { /* */ }
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "id" }, 400);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: r } = await db.from("payroll_retro_adjustments").select("*").eq("id", id).maybeSingle();
  // Bara färska, väntande och ej mejlade rader — anroparen behöver inte litas på.
  if (!r || r.status !== "pending_attest" || r.email_sent_at || Date.now() - new Date(r.created_at).getTime() > 86_400_000) return json({ status: "hoppar_over" });
  const { data: claimed } = await db.from("payroll_retro_adjustments").update({ email_sent_at: new Date().toISOString() }).eq("id", id).is("email_sent_at", null).select("id");
  if (!claimed?.length) return json({ status: "redan_skickad" });

  const [{ data: emp }, { data: audit }, { data: per }, { data: approvers }, { data: actor }] = await Promise.all([
    db.from("employees").select("first_name,last_name").eq("id", r.employee_id).maybeSingle(),
    db.from("manual_stamp_audit").select("before_entries,after_entries").eq("id", r.audit_id).maybeSingle(),
    db.from("payroll_periods").select("period").eq("id", r.original_period_id).maybeSingle(),
    db.from("retro_approvers").select("user_id"),
    r.created_by ? db.from("staff").select("first_name,last_name").eq("user_id", r.created_by).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const to: string[] = [];
  for (const a of approvers ?? []) {
    const { data } = await db.auth.admin.getUserById(a.user_id);
    if (data.user?.email) to.push(data.user.email);
  }
  const { data: st } = await db.from("report_email_settings").select("smtp_host,smtp_port,smtp_user,sender_name").eq("id", true).maybeSingle();
  const password = Deno.env.get("LOOPIA_SMTP_PASSWORD");
  const release = () => db.from("payroll_retro_adjustments").update({ email_sent_at: null }).eq("id", id);
  if (!password || !st?.smtp_host || !st?.smtp_user || !to.length) { await release(); return json({ status: "ej_skickad" }); }

  const namn = emp ? `${emp.first_name} ${emp.last_name}` : "Okänd";
  const dag = new Date(r.work_day + "T12:00:00Z").toLocaleDateString("sv-SE", { day: "numeric", month: "long", year: "numeric" });
  const row = (k: string, v: string) => `<tr><td style="padding:4px 8px;color:#555">${k}</td><td style="padding:4px 8px"><strong>${esc(v)}</strong></td></tr>`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#1f2a30"><h2 style="color:#1f4d6b">Efterjustering att godkänna</h2>
<p>Lönen för ${esc(per?.period ?? "perioden")} är redan utbetald. Efterjusteringen kommer inte med i nästa lön förrän någon av godkännarna har godkänt den.</p>
<table style="border-collapse:collapse">${row("Person", namn)}${row("Dag", dag)}${row("Före", times(audit?.before_entries))}${row("Efter", times(audit?.after_entries))}${row("Timmar", sign(Number(r.hours_diff)) + " h")}${row("Belopp", sign(Number(r.amount_diff)) + " kr")}${row("Orsak", r.reason ?? "saknas")}${row("Registrerad av", actor ? `${actor.first_name} ${actor.last_name}` : "okänd")}</table>
<p><a href="https://makrilltrade.com/efterjusteringar" style="display:inline-block;background:#1f4d6b;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">Öppna godkännandet</a></p></div>`;
  const b64 = (s: string) => { const by = new TextEncoder().encode(s); let o = ""; for (let i = 0; i < by.length; i += 8192) o += String.fromCharCode(...by.subarray(i, i + 8192)); return btoa(o); };
  const hdr = (v: string) => (/^[\x00-\x7F]*$/.test(v) ? v : `=?UTF-8?B?${b64(v)}?=`);
  const mime = [
    `From: ${hdr(st.sender_name ?? "Makrill Trade")} <${st.smtp_user}>`, `To: ${to.join(", ")}`,
    `Subject: ${hdr(`Efterjustering att godkänna: ${namn} ${dag} (${sign(Number(r.amount_diff))} kr)`)}`,
    `Date: ${new Date().toUTCString().replace("GMT", "+0000")}`, `Message-ID: <${crypto.randomUUID()}@fiskskaldjur.se>`,
    "MIME-Version: 1.0", 'Content-Type: text/html; charset="UTF-8"', "Content-Transfer-Encoding: base64", "",
    b64(html).replace(/.{76}/g, "$&\r\n"),
  ].join("\r\n");
  try {
    await sendSmtp({ host: st.smtp_host, port: Number(st.smtp_port ?? 465), user: st.smtp_user, password, from: st.smtp_user, to, data: mime });
  } catch (e) {
    console.error("Efterjusteringsmejl SMTP-fel:", String((e as Error)?.message ?? e).split(password).join("***"));
    await release();
    return json({ status: "fel" }, 500);
  }
  return json({ status: "skickad" });
});
