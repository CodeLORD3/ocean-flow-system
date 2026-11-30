import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: vi.fn() } }));
vi.mock("@/hooks/useHaccpDay", () => ({ fetchHaccpStatus: vi.fn() }));
import { dagsavslutPoster } from "@/lib/dagsavslut";
const base = { dagsrapport_klar: true, inventering_klar: true, grossistorder_klar: true, inkop_klar: true };
describe("HACCP i dagens avslut", () => {
  it("behåller fyra poster när kravet är av", () => expect(dagsavslutPoster({ ...base, haccp_required: false })).toHaveLength(4));
  it("visar en femte osignerad post när kravet gäller", () => {
    const posts = dagsavslutPoster({ ...base, haccp_required: true, haccp_klar: false });
    expect(posts).toHaveLength(5);
    expect(posts[4]).toEqual({ nyckel: "haccp", etikett: "HACCP dagsjournal", klar: false, sida: "/haccp" });
  });
  it("markerar signerad HACCP som klar", () => expect(dagsavslutPoster({ ...base, haccp_required: true, haccp_klar: true })[4].klar).toBe(true));
});