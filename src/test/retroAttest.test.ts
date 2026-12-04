import { describe, expect, it } from "vitest";
import { retroPayable, retroPendingCount } from "@/lib/retroAttest";

describe("efterjustering kräver attest", () => {
  it("bara attesterad får gå till lön", () => {
    expect(retroPayable("pending_attest")).toBe(false);
    expect(retroPayable("rejected")).toBe(false);
    expect(retroPayable("attested")).toBe(true);
  });
  it("räknar väntande", () => {
    expect(retroPendingCount([{ status: "pending_attest" }, { status: "rejected" }, { status: "pending_attest" }])).toBe(2);
  });
});

import { weekdayDate } from "@/lib/retroAttest";
describe("datum i godkännandelistan", () => {
  it("visar veckodag och datum", () => {
    expect(weekdayDate("2026-12-04")).toBe("Fredag 4 december 2026");
  });
});
