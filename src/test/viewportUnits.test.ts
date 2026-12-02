import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { cn } from "@/lib/utils";

const NEW_UNIT = /(\d|-)([dsl])v([hw])\b/;
const SUPPORTS = /^supports-\[(height|width):100([dsl])v([hw])\]:/;

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx?|jsx?|css)$/.test(name) && !/\.test\./.test(name)) out.push(p);
  }
  return out;
}

/** Each class token with a new unit must sit behind supports-[…] and have its vh/vw fallback in the same string. */
function problemsInClassSource(src: string): string[] {
  const problems: string[] = [];
  for (const m of src.matchAll(/"[^"\n]*"|'[^'\n]*'|`[^`]*`/g)) {
    const tokens = m[0].slice(1, -1).split(/\s+/);
    for (const t of tokens) {
      if (!NEW_UNIT.test(t)) continue;
      const s = t.match(SUPPORTS);
      if (!s) { problems.push(`${t}: not behind supports-[…]`); continue; }
      const rest = t.replace(SUPPORTS, "");
      if (!rest) continue;
      const fallback = rest.endsWith(`-${s[2]}v${s[3]}`)
        ? rest.slice(0, -3) + "screen"
        : rest.replace(/([dsl])v([hw])/g, "v$2");
      if (!tokens.includes(fallback)) problems.push(`${t}: missing fallback ${fallback}`);
    }
  }
  return problems;
}

/** In CSS, every declaration using a new unit must be inside @supports and the selector must also have a vh/vw rule. */
function problemsInCss(src: string): string[] {
  const problems: string[] = [];
  const lines = src.split("\n");
  lines.forEach((line, i) => {
    if (/^\s*@/.test(line) || !/:\s*[^;]*\d([dsl])v[hw]/.test(line)) return;
    const before = lines.slice(Math.max(0, i - 6), i).join("\n");
    if (!/@supports\s*\((height|width):\s*100[dsl]v[hw]\)/.test(before)) problems.push(`line ${i + 1}: ${line.trim()}`);
  });
  return problems;
}

describe("newer viewport units always have a vh/vw fallback", () => {
  it("guard catches an unguarded unit", () => {
    // Built by concatenation so Tailwind's content scan never emits an unguarded rule for it.
    const bare = "h-[100" + "dvh]";
    expect(problemsInClassSource(`"${bare} p-2"`)).toHaveLength(1);
    expect(problemsInClassSource('"supports-[height:100dvh]:h-[100dvh]"')).toHaveLength(1);
    expect(problemsInClassSource('"h-[100vh] supports-[height:100dvh]:h-[100dvh]"')).toHaveLength(0);
    expect(problemsInCss("a {\n  height: 100dvh;\n}")).toHaveLength(1);
  });

  it("no file in src uses one without the fallback pattern", () => {
    const problems: string[] = [];
    for (const file of walk("src")) {
      if (file.endsWith("tailwind.config.lov.json")) continue;
      const src = readFileSync(file, "utf8");
      if (!NEW_UNIT.test(src)) continue;
      const found = file.endsWith(".css") ? problemsInCss(src) : problemsInClassSource(src);
      problems.push(...found.map((p) => `${file}: ${p}`));
    }
    expect(problems).toEqual([]);
  });
});

describe("cn keeps fallback and override", () => {
  it("keeps both for a responsive pair", () => {
    const out = cn("sm:max-h-[90vh] supports-[height:100dvh]:sm:max-h-[90dvh]").split(" ");
    expect(out).toContain("sm:max-h-[90vh]");
    expect(out).toContain("supports-[height:100dvh]:sm:max-h-[90dvh]");
  });
  it("keeps both when merged with unrelated classes", () => {
    const out = cn("flex max-h-[85vh] supports-[height:100dvh]:max-h-[85dvh]", "p-4", "min-h-screen supports-[height:100svh]:min-h-svh").split(" ");
    expect(out).toEqual(expect.arrayContaining(["max-h-[85vh]", "supports-[height:100dvh]:max-h-[85dvh]", "min-h-screen", "supports-[height:100svh]:min-h-svh"]));
  });
  it("a caller's pair replaces the base pair", () => {
    expect(cn("max-h-[calc(100vh-2rem)] supports-[height:100dvh]:max-h-[calc(100dvh-2rem)]", "max-h-[100vh] supports-[height:100dvh]:max-h-[100dvh]"))
      .toBe("max-h-[100vh] supports-[height:100dvh]:max-h-[100dvh]");
  });
  it("a caller's plain class still wins over both, as before", () => {
    expect(cn("max-h-[85vh] supports-[height:100dvh]:max-h-[85dvh]", "max-h-[60vh]")).toBe("max-h-[60vh]");
  });
  it("a caller's sm: class does not remove the unprefixed pair", () => {
    expect(cn("max-h-[100vh] supports-[height:100dvh]:max-h-[100dvh]", "sm:max-h-[92vh]"))
      .toBe("max-h-[100vh] supports-[height:100dvh]:max-h-[100dvh] sm:max-h-[92vh]");
  });
});
