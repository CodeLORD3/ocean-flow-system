import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/appUpdate", () => ({ registerAppUpdates: () => {}, checkForUpdateNow: async () => {} }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { purchaseNav } from "@/components/ProductionSidebar";
import { canAccessRoute } from "@/lib/pageAccess";

describe("Grossist-menyn: Etiketter", () => {
  it("har en rad till /etiketter", () => {
    expect(purchaseNav.some((i) => i.url === "/etiketter")).toBe(true);
  });
  it("grossistportalen får öppna /etiketter", () => {
    expect(canAccessRoute("production", "/etiketter")).toBe(true);
  });
});
