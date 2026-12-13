import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { transpileModule, ScriptTarget } from "typescript";
import { buildPostingPlan, postingPayload } from "../../supabase/functions/_shared/purchasing/postingPlan";
import { INKOPSLAGER_ID, morningSkipReason } from "../../supabase/functions/_shared/purchasing/morningRoutine";

type Row = Record<string, any>;
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const js = (source: string) => transpileModule(source, { compilerOptions: { target: ScriptTarget.ES2022 } }).outputText;

function splitExpressions(text: string): string[] {
  let depth = 0, quoted = false, start = 0;
  const parts: string[] = [];
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '"') quoted = !quoted;
    if (!quoted) {
      if (text[i] === "(") depth++;
      if (text[i] === ")") depth--;
      if (text[i] === "," && depth === 0) { parts.push(text.slice(start, i)); start = i + 1; }
    }
  }
  parts.push(text.slice(start));
  return parts;
}

// Minimal in-memory query interpreter: executes the actual production filters.
function database(tables: Record<string, Row[]>) {
  const updates: { table: string; id: string; value: Row }[] = [];
  const posted: string[] = [];
  return {
    updates, posted,
    from(table: string) {
      const filters: ((row: Row) => boolean)[] = [];
      let change: Row | undefined;
      let from = 0, to = Infinity;
      const q: any = {
        select: () => q, order: () => q,
        eq: (key: string, value: unknown) => { filters.push(row => row[key] === value); return q; },
        is: (key: string, value: unknown) => { filters.push(row => (row[key] ?? null) === value); return q; },
        in: (key: string, values: unknown[]) => { filters.push(row => values.includes(row[key])); return q; },
        lt: (key: string, value: string) => { filters.push(row => row[key] < value); return q; },
        or: (expression: string) => {
          const branches = splitExpressions(expression).map(part => {
            const match = /^(\w+)\.(not\.is|is|in)\.(.+)$/.exec(part);
            if (!match) throw new Error(`Unsupported query expression: ${part}`);
            const [, key, op, value] = match;
            if (op === "not.is" && value === "null") return (row: Row) => row[key] != null;
            if (op === "is" && value === "null") return (row: Row) => row[key] == null;
            if (op === "in") {
              const values = splitExpressions(value.slice(1, -1)).map(v => v.replace(/^"|"$/g, ""));
              return (row: Row) => values.includes(row[key]);
            }
            throw new Error(`Unsupported operation: ${op}`);
          });
          filters.push(row => branches.some(branch => branch(row)));
          return q;
        },
        update: (value: Row) => { change = value; return q; },
        range: (a: number, b: number) => { from = a; to = b; return q; },
        then: (resolve: (value: unknown) => void) => {
          const rows = (tables[table] ?? []).filter(row => filters.every(filter => filter(row))).slice(from, to + 1);
          if (change) for (const row of rows) {
            updates.push({ table, id: row.id, value: { ...change } });
            Object.assign(row, change);
          }
          return Promise.resolve({ data: rows, error: null }).then(resolve);
        },
      };
      return q;
    },
    async rpc(name: string, args: Row) {
      if (name !== "post_purchase_report") throw new Error("Unexpected RPC");
      posted.push(args.p_report_id);
      return { data: ["lot"], error: null };
    },
  };
}

const archiveSource = readFileSync("supabase/functions/archive-daily-reports/index.ts", "utf8");
const archiveStart = archiveSource.indexOf("  const { data, error } = await supabase");
const archiveEnd = archiveSource.indexOf("  if (error)", archiveStart);
if (archiveStart < 0 || archiveEnd < 0) throw new Error("Archive query missing");
const archive = new AsyncFunction("supabase", "now", "todayISO",
  js(archiveSource.slice(archiveStart, archiveEnd)) + "return data;");

describe("inköpens automatiska arkivering", () => {
  const row = (overrides: Row = {}) => ({ id: "report", status: "Godkänd", posted_at: null,
    archived_at: null, report_date: "2026-12-12", ...overrides });
  it.each(["Klar", "Godkänd", "Bearbetar"])("bevarar obokförd %s", async status => {
    const c = database({ purchase_reports: [row({ status })] });
    expect(await archive(c, new Date("2026-12-13T00:01:00Z"), "2026-12-13")).toHaveLength(0);
    expect(c.updates).toHaveLength(0);
  });
  it.each(["Fel", "Avvisad", "Inga produkter hittades"])("arkiverar obokförd %s", async status => {
    const c = database({ purchase_reports: [row({ status })] });
    expect(await archive(c, new Date("2026-12-13T00:01:00Z"), "2026-12-13")).toHaveLength(1);
    expect(c.updates[0].value.archived_at).toBe("2026-12-13T00:01:00.000Z");
  });
  it("arkiverar bokförda men lämnar dagens och redan arkiverade rapporter", async () => {
    const c = database({ purchase_reports: [row({ id: "posted", posted_at: "2026-12-12T10:00:00Z" }),
      row({ id: "today", status: "Fel", report_date: "2026-12-13" }),
      row({ id: "archived", status: "Fel", archived_at: "2026-12-12T00:01:00Z" })] });
    expect((await archive(c, new Date("2026-12-13T00:01:00Z"), "2026-12-13")).map((r: Row) => r.id)).toEqual(["posted"]);
  });
});

const routineSource = readFileSync("supabase/functions/inkop-morgonrutin/index.ts", "utf8");
const routineStart = routineSource.indexOf("    const reports = await pages<any>");
const routineEnd = routineSource.indexOf("    // Steg 3:", routineStart);
if (routineStart < 0 || routineEnd < 0) throw new Error("Posting step missing");
const step = new AsyncFunction("client", "pages", "products", "supplierById", "morningSkipReason", "buildPostingPlan",
  "postingPayload", "preview", "hoppade", "ejBokforda", "bokforPlan", "INKOPSLAGER_ID",
  "let bokforda = 0, partier = 0, errors = 0;\n" + js(routineSource.slice(routineStart, routineEnd)) +
  "return { bokforda, errors, hoppade, ejBokforda };");
const report = (overrides: Row = {}) => ({ id: "report", status: "Godkänd", total_amount: 999,
  posted_at: null, archived_at: null, file_name: "GFA.pdf", ...overrides });
const line = (overrides: Row = {}) => ({ id: "line", report_id: "report", product_id: "fish",
  product_name: "Torsk", quantity: 2, unit: "kg", unit_price: 10, line_total: 20, lot_numbers: ["batch"], ...overrides });
async function run(c: ReturnType<typeof database>) {
  const pages = async (read: (a: number, b: number) => PromiseLike<{ data: Row[] }>) => (await read(0, 999)).data;
  return step(c, pages, [{ id: "fish", name: "Torsk", unit: "kg" }], new Map(), morningSkipReason,
    buildPostingPlan, postingPayload, false, [], [], [], INKOPSLAGER_ID);
}

describe("återförsök av redan godkända inköp", () => {
  it("bokför Godkänd när hindret är borta utan att ändra status eller summa", async () => {
    const r = report();
    const c = database({ purchase_reports: [r], purchase_report_lines: [line()] });
    expect((await run(c)).bokforda).toBe(1);
    expect(c.posted).toEqual(["report"]);
    expect(c.updates).toHaveLength(0);
    expect(r.status).toBe("Godkänd");
    expect(r.total_amount).toBe(999);
  });
  it("loggar kvarvarande hinder utan att ändra redan godkänd summa", async () => {
    const r = report();
    const c = database({ purchase_reports: [r], purchase_report_lines: [line({ product_id: null })] });
    expect((await run(c)).ejBokforda).toEqual([{ file_name: "GFA.pdf", orsak: "Torsk: ingen produkt kopplad" }]);
    expect(c.posted).toHaveLength(0);
    expect(c.updates).toHaveLength(0);
    expect(r.total_amount).toBe(999);
  });
  it.each(["Klar", "Godkänd"])("tillämpar hoppa-över-regeln på %s", async status => {
    const c = database({ purchase_reports: [report({ status, file_name: "Stockholm.pdf" })], purchase_report_lines: [line()] });
    expect((await run(c)).hoppade).toEqual([{ file_name: "Stockholm.pdf", orsak: expect.stringContaining("Stockholm") }]);
    expect(c.posted).toHaveLength(0);
    expect(c.updates).toHaveLength(0);
  });
  it("bekräftar fortfarande Klar med radtotalen", async () => {
    const c = database({ purchase_reports: [report({ status: "Klar" })], purchase_report_lines: [line()] });
    expect((await run(c)).bokforda).toBe(1);
    expect(c.updates).toEqual([{ table: "purchase_reports", id: "report", value: { status: "Godkänd", total_amount: 20 } }]);
  });
  it("rör inte bokförda, arkiverade eller avvisade rapporter", async () => {
    const c = database({ purchase_reports: [report({ id: "posted", posted_at: "2026-12-12T10:00:00Z" }),
      report({ id: "archived", archived_at: "2026-12-12T00:01:00Z" }), report({ id: "rejected", status: "Avvisad" })] });
    expect((await run(c)).bokforda).toBe(0);
    expect(c.updates).toHaveLength(0);
    expect(c.posted).toHaveLength(0);
  });
});