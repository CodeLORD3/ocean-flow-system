// One-off seeder that creates auth users for the 6 staff members and links
// them to their staff records and writes behörigheten till user_scopes.
// Safe to re-run: existing users get their password reset and links updated.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const sb = createClient(SUPABASE_URL, SERVICE_ROLE, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const ZOLLIKON_STORE_ID   = "93adfded-5d68-41e3-9b00-c3b3db4f5ee4";
const STOCKHOLM_STORE_ID  = "eb3b69e6-cf80-4cef-aaba-c5fe2c5151d7";
const TORGET_STORE_ID     = "b541f4c6-1ac0-4127-8af3-761ce3ecbbd7";
const TORSLANDA_STORE_ID  = "857b421c-8319-4a66-97c1-7bff980f4967";
const AMHULT_STORE_ID     = "1426d0bb-dd09-46be-9d11-bc96d203eede";
const SARO_STORE_ID       = "9ca4f9de-5a14-4bdf-90e7-b22246d41f55";

type SeedUser = {
  email: string;
  oldEmail?: string;
  password: string;
  first: string;
  last?: string;
  portals: string[];
  store: string | null;
  stores?: string[];
  /** Testkonton ska inte tvingas byta lösenord vid inloggning */
  keepPassword?: boolean;
};

const USERS: SeedUser[] = [
  { email: "annalilham@gmail.com",        oldEmail: "info@fiskskaldjur.ch", password: "Anna123",    first: "Anna",    portals: ["shop"],                            store: ZOLLIKON_STORE_ID },
  { email: "robinelzerqvist@icloud.com",  oldEmail: "info@fiskskaldjur.se", password: "Robin123",   first: "Robin",   portals: ["wholesale", "production"],         store: null },
  { email: "timhvarfvenius@gmail.com",    password: "Tim123",     first: "Tim",     portals: ["shop", "wholesale", "production"], store: null },
  { email: "joakim@fiskskaldjur.ch",      password: "Joakim123",  first: "Joakim",  portals: ["shop", "wholesale", "production"], store: null },
  { email: "baldvin@fiskskaldjur.se",     password: "Baldvin123", first: "Baldvin", portals: ["shop", "wholesale", "production"], store: null },
  { email: "mensurmehamed23@gmail.com",   oldEmail: "mensur@fiskskaldjur.se", password: "Mensur123",  first: "Mensur",  portals: ["production"],                      store: null },
  { email: "vilma.gunnarsson@gmail.com",  password: "Vilma123",   first: "Vilma",   last: "Andersson", portals: ["shop"],         store: null, stores: [STOCKHOLM_STORE_ID] },
  { email: "fredric.lindqvist@calixter.com", password: "Fredric123", first: "Fredric", last: "Lindqvist", portals: ["shop", "wholesale", "production"], store: null, stores: [STOCKHOLM_STORE_ID, TORGET_STORE_ID, AMHULT_STORE_ID, SARO_STORE_ID] },
  { email: "erik.olof.franzen@gmail.com", password: "Erik123", first: "Erik", last: "Franzén", portals: ["shop"], store: SARO_STORE_ID, stores: [SARO_STORE_ID] },
  { email: "ewa.ahlander@hotmail.com", oldEmail: "ewaahlander@gmail.com", password: "Ewa123", first: "Ewa", last: "Ahlander", portals: ["shop"], store: AMHULT_STORE_ID, stores: [AMHULT_STORE_ID] },
  // --- Testkonton för manuell testning (Makrill Trade) ---
  { email: "testgrossist@makrilltrade.com", password: "TestGrossist2026!", first: "Testperson", last: "A", portals: ["wholesale", "production"], store: null, stores: [], keepPassword: true },
  { email: "testbutik@makrilltrade.com", password: "TestButik2026!", first: "Testperson", last: "B", portals: ["shop"], store: TORSLANDA_STORE_ID, stores: [TORSLANDA_STORE_ID], keepPassword: true },
  { email: "blankaofta@gmail.com", password: "Benny123", first: "Benny", last: "Andersson", portals: ["shop"], store: "857b421c-8319-4a66-97c1-7bff980f4967", stores: ["857b421c-8319-4a66-97c1-7bff980f4967"] },
];

Deno.serve(async (req) => {
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "*",
  };
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  // Skapar konton och byter lösenord: bara inloggad plattformsadmin.
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
  const { data: caller } = await sb.auth.getUser(token);
  const { data: allowed } = caller?.user
    ? await sb.from("user_roles").select("role").eq("user_id", caller.user.id).eq("role", "platform_admin").maybeSingle()
    : { data: null };
  if (!allowed) return new Response(JSON.stringify({ error: "Behörighet saknas" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  const results: any[] = [];

  // Städa bort utgångna dubblettkonton innan seeding
  const STALE_EMAILS = ["ewaahlander@gmail.com"];
  {
    const { data: pre } = await sb.auth.admin.listUsers({ page: 1, perPage: 200 });
    for (const stale of STALE_EMAILS) {
      const dup = pre?.users.find((x) => x.email?.toLowerCase() === stale);
      if (dup) {
        const { error } = await sb.auth.admin.deleteUser(dup.id);
        results.push({ email: stale, status: error ? `delete-failed: ${error.message}` : "stale-deleted" });
      }
    }
  }

  // Fetch all users once
  const { data: list } = await sb.auth.admin.listUsers({ page: 1, perPage: 200 });

  for (const u of USERS) {
    let user =
      list?.users.find((x) => x.email?.toLowerCase() === u.email.toLowerCase()) ||
      (u.oldEmail
        ? list?.users.find((x) => x.email?.toLowerCase() === u.oldEmail!.toLowerCase())
        : undefined);

    if (!user) {
      const { data, error } = await sb.auth.admin.createUser({
        email: u.email,
        password: u.password,
        email_confirm: true,
      });
      if (error) {
        results.push({ email: u.email, status: "create-failed", error: error.message });
        continue;
      }
      user = data.user!;
      results.push({ email: u.email, status: "created" });
    } else {
      const { error } = await sb.auth.admin.updateUserById(user.id, {
        email: u.email,
        password: u.password,
        email_confirm: true,
      });
      results.push({ email: u.email, status: error ? "update-failed" : "password-reset", error: error?.message });
    }

    // Find staff row by first_name (+ last_name when provided), otherwise create
    let staffQuery = sb.from("staff").select("id").ilike("first_name", u.first);
    if (u.last) staffQuery = staffQuery.ilike("last_name", u.last);
    const { data: staffRows } = await staffQuery.limit(1);

    let staffId = staffRows?.[0]?.id;

    if (!staffId) {
      const { data: created, error: cErr } = await sb
        .from("staff")
        .insert({ first_name: u.first, last_name: u.last ?? "", email: u.email })
        .select("id")
        .single();
      if (cErr) {
        results.push({ email: u.email, link: `create-staff-error: ${cErr.message}` });
        continue;
      }
      staffId = created!.id;
    }

    const { error: e2 } = await sb
      .from("staff")
      .update({
        user_id: user!.id,
        email: u.email,
        must_change_password: u.keepPassword ? false : true,
      })
      .eq("id", staffId);

    // Behörighet: user_scopes är enda källan.
    const storeIds: string[] = u.stores ?? (u.store ? [u.store] : []);
    await sb.from("user_scopes").delete().eq("user_id", user!.id).in("scope_type", ["portal", "store"]);
    const rows = [
      ...(u.portals ?? []).map((p: string) => ({ user_id: user!.id, scope_type: "portal", scope_value: p })),
      ...storeIds.map((sid) => ({ user_id: user!.id, scope_type: "store", scope_value: sid })),
    ];
    if (rows.length) await sb.from("user_scopes").upsert(rows, { onConflict: "user_id,scope_type,scope_value" });
    results.push({ email: u.email, link: e2 ? `error: ${e2.message}` : "linked" });
  }

  return new Response(JSON.stringify({ results }, null, 2), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
