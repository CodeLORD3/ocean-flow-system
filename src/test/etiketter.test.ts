import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { isLabelMessage, labelIds, labelPrintRow, labelRows, labelTarget } from "@/pages/Etiketter";
import { canAccessRoute } from "@/lib/pageAccess";

describe("Etikettbrons tillåtna begäranden", () => {
  it("godtar bara den egna ramen, etikettkanalen och numeriskt id", () => {
    const frame = {} as Window;
    expect(isLabelMessage({ source: frame, data: { kanal: "etiketter", id: 1 } }, frame)).toBe(true);
    expect(isLabelMessage({ source: {} as Window, data: { kanal: "etiketter", id: 1 } }, frame)).toBe(false);
    expect(isLabelMessage({ source: frame, data: { kanal: "annat", id: 1 } }, frame)).toBe(false);
    expect(isLabelMessage({ source: frame, data: { kanal: "etiketter", id: "1" } }, frame)).toBe(false);
    expect(isLabelMessage({ source: null, data: { kanal: "etiketter", id: 1 } }, null)).toBe(false);
  });
  it("tillåter bara de fyra etikettmålen och aldrig radering av artiklar", () => {
    for (const name of ["settings", "family_edits", "article_edits", "articles"]) expect(labelTarget(name)).toBe(name);
    expect(() => labelTarget("shifts")).toThrow();
    expect(() => labelTarget("toString")).toThrow();
    expect(() => labelTarget("articles", true)).toThrow();
  });
  it("behåller endast tillåtna fält och ersätter updated_at", () => {
    const [row] = labelRows("settings", [{ key: "foretag", value: {}, updated_by: "annan", updated_at: "gammal", salary: 100 }]);
    expect(Object.keys(row).sort()).toEqual(["key", "updated_at", "value"]);
    expect(row.updated_at).not.toBe("gammal");
  });
  it("begränsar upsert till 200 rader", () => {
    expect(labelRows("settings", Array.from({ length: 200 }, () => ({ key: "k", value: {} })))).toHaveLength(200);
    expect(() => labelRows("settings", Array.from({ length: 201 }, () => ({})))).toThrow();
  });
  it("begränsar radering till 200 strängar", () => {
    expect(labelIds(Array(200).fill("a"))).toHaveLength(200);
    expect(() => labelIds(Array(201).fill("a"))).toThrow();
    expect(() => labelIds([123])).toThrow();
  });
  it("tillåter utskrift av 1 till 200 heltalskopior och rätt datatyper", () => {
    const row = { article_id: "a", copies: 1, weight_g: null, details: {} };
    expect(labelPrintRow(row)).toEqual(row);
    expect(labelPrintRow({ ...row, copies: 200, weight_g: 500 }).copies).toBe(200);
    for (const copies of [0, 201, 1.5]) expect(() => labelPrintRow({ ...row, copies })).toThrow();
    expect(() => labelPrintRow({ ...row, weight_g: "500" })).toThrow();
    expect(() => labelPrintRow({ ...row, details: [] })).toThrow();
  });
  it("ger samma sidbehörighet som omvandlingsrecept", () => {
    expect(canAccessRoute("shop", "/etiketter")).toBe(false);
    expect(canAccessRoute("production", "/etiketter")).toBe(true);
    expect(canAccessRoute("wholesale", "/etiketter")).toBe(true);
  });
});