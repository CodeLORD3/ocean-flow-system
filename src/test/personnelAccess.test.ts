import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canManageAccessOf, grantableRoles } from "@/lib/roles";

const dir = "drizzle/migrations";
const later = readdirSync(dir).filter((f) => /^\d+_.*\.sql$/.test(f) && f >= "0155").sort();
const sql = later.map((f) => readFileSync(`${dir}/${f}`, "utf8")).join("\n");
/** Senaste definitionen av en funktion. */
const fn = (name: string) => sql.split(`FUNCTION public.${name}(`).slice(1).filter((s) => /^[^)]*\)*\s*RETURNS/.test(s)).pop()?.split("$$;")[0] ?? "";

describe("rätt till personalkort och anställningar", () => {
  it("personaladmin avgörs av riktig roll, aldrig av portal", () => {
    const body = fn("is_personnel_admin");
    expect(body).toContain("public.user_roles");
    expect(body).toContain("'admin','platform_admin','company_admin'");
    expect(body).not.toMatch(/user_scopes|has_role/);
  });
  it("namnlistan ger bara namn, koppling och enhet", () => {
    const returns = fn("employee_names").match(/RETURNS TABLE\(([^)]*)\)/)?.[1] ?? "";
    expect(returns.split(",").map((c) => c.trim().split(" ")[0])).toEqual(["id", "staff_id", "first_name", "last_name", "is_active", "store_ids"]);
  });
  it("lön, telefon och ålder kan inte läsas direkt ur personaltabellen", () => {
    const cols = sql.match(/GRANT SELECT \(([^)]*)\) ON public\.staff TO authenticated/)?.[1] ?? "";
    expect(cols).toContain("first_name");
    expect(cols).not.toMatch(/hourly_rate|monthly_salary|employment_type|phone|age\b/);
  });
  it("funktioner som skapar konton eller ändrar personal kräver riktig roll", () => {
    for (const f of ["staff-account-email", "contract-send", "fortnox-employee-sync", "fortnox-employee-gaps", "fortnox-import-employees"]) {
      expect(readFileSync(`supabase/functions/${f}/index.ts`, "utf8")).toContain("is_personnel_admin");
    }
    for (const f of ["seed-one-staff-user", "seed-staff-users"]) {
      const src = readFileSync(`supabase/functions/${f}/index.ts`, "utf8");
      const guard = src.indexOf("if (!allowed) return");
      expect(guard).toBeGreaterThan(0);
      expect(guard).toBeLessThan(src.search(/auth\.admin\./));
    }
  });
  it("bolagsadmin skriver aldrig roller direkt och ändrar inte en administratörs konto", () => {
    const body = fn("is_access_admin");
    expect(body).toContain("('admin','platform_admin')");
    expect(body).not.toMatch(/company_admin|user_scopes/);
    expect(sql).toMatch(/ALTER POLICY "Admins can manage roles" ON public\.user_roles USING \(public\.is_access_admin\(\)\)/);
    const src = readFileSync("supabase/functions/staff-account-email/index.ts", "utf8");
    expect(src.indexOf("await mayChangeAccount(authUserId)")).toBeLessThan(src.indexOf('"PUT"'));
  });
  it("bolagsadmin delar ut roller via kontrollen i databasen, aldrig admin och aldrig till sig själv", () => {
    const guard = sql.split("FUNCTION public._company_access_guard(")[1].split("$$;")[0];
    const roles = guard.match(/c_roles constant text\[\] := ARRAY\[([^\]]*)\]/)?.[1] ?? "";
    expect(roles).toContain("'store_manager'");
    expect(roles).toContain("'company_admin'");
    expect(roles).not.toMatch(/'(admin|platform_admin|group_admin|region_admin|owner)'/);
    expect(guard).toContain("v_user = auth.uid()");
    for (const f of ["set_user_access", "set_store_membership"]) {
      const body = sql.split(`FUNCTION public.${f}(`).pop()!.split("$$;")[0];
      const at = body.indexOf("_company_access_guard(");
      expect(at).toBeGreaterThan(0);
      expect(at).toBeLessThan(body.search(/DELETE FROM|INSERT INTO/));
    }
  });
  it("bolagsadmin ser bara tillåtna roller och kan inte öppna sig själv eller en administratör", () => {
    const me = { user_id: "l", primary_role: "company_admin", portal_access: ["wholesale", "shop"] };
    expect(grantableRoles(me).map((r) => r.key)).toEqual(["company_admin", "wholesale_staff", "multi_store_manager", "store_manager", "store_staff"]);
    expect(canManageAccessOf(me, { user_id: "a", primary_role: null })).toBe(true);
    expect(canManageAccessOf(me, me)).toBe(false);
    expect(canManageAccessOf(me, { user_id: "b", primary_role: "platform_admin" })).toBe(false);
    expect(canManageAccessOf({ user_id: "o", primary_role: "store_staff", portal_access: ["shop"] }, { user_id: "a" })).toBe(false);
    const caisa = { user_id: "c", primary_role: "platform_admin", portal_access: ["admin"] };
    expect(grantableRoles(caisa)).toHaveLength(8);
    expect(canManageAccessOf(caisa, me)).toBe(true);
  });
});
