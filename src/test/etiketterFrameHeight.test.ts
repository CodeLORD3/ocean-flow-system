import { describe, it, expect, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { LABEL_FRAME_CLASS } from "@/pages/Etiketter";

describe("Etiketter iframe height", () => {
  const classes = LABEL_FRAME_CLASS.split(/\s+/);
  it("has an unconditional vh base height", () => {
    expect(classes).toContain("h-[calc(100vh-10rem)]");
  });
  it("uses dvh only behind @supports", () => {
    expect(classes.filter((c) => c.includes("dvh"))).toEqual(["supports-[height:100dvh]:h-[calc(100dvh-10rem)]"]);
  });
  it("has a 40rem minimum height", () => {
    expect(classes).toContain("min-h-[40rem]");
  });
});
