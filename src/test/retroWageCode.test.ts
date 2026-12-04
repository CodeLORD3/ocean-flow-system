import { describe, expect, it } from "vitest";
import { retroWageCodeMissing } from "@/lib/retroWageCode";

describe("efterjustering utan löneart", () => {
  const retro = [{ line_type: "EFTERJUSTERING", source_type: "payroll_retro" }];
  it("blockerar export när efterjustering saknar aktiv löneart", () => {
    expect(retroWageCodeMissing(retro, [{ line_type: "ARB", active: true }])).toBe(true);
    expect(retroWageCodeMissing(retro, [{ line_type: "EFTERJUSTERING", active: false }])).toBe(true);
  });
  it("släpper när löneart finns eller perioden saknar efterjustering", () => {
    expect(retroWageCodeMissing(retro, [{ line_type: "EFTERJUSTERING", active: true }])).toBe(false);
    expect(retroWageCodeMissing([{ line_type: "ARB" }], [])).toBe(false);
  });
});
