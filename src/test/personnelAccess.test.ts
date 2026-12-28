import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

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
});
