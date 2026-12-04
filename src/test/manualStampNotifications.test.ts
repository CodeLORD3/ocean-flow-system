import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

const original = readFileSync("drizzle/migrations/0114_manual_stamp_approval_no_recompute.sql", "utf8");
const migration = readFileSync("drizzle/migrations/0116_manual_stamp_notifications_no_email.sql", "utf8");
const body = (sql: string) => sql.match(/DECLARE who text;[\s\S]*?END \$\$;/)?.[0];

describe("manual stamp approval notifications", () => {
  it("removes only the email HTTP call, preserving the complete in-app notification body", () => {
    const oldBody = body(original);
    expect(oldBody).toBeDefined();
    expect(oldBody).toContain("PERFORM net.http_post(");
    const expected = oldBody?.replace(/ PERFORM net\.http_post\([\s\S]*?body:=jsonb_build_object\('audit_id',NEW.id\)\);\n/, "");
    expect(body(migration)).toBe(expected);
    expect(migration).not.toContain("net.http_post");
  });

  it("removes the retro-notify email sender source", () => {
    expect(existsSync("supabase/functions/retro-notify/index.ts")).toBe(false);
  });
});