import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { notificationStoreFilter } from "@/hooks/useNotifications";

describe("Egna passnotiser utanför vald butik", () => {
  it("behåller personlig passnotis oavsett butik men kräver den egna mottagaren", () => {
    expect(notificationStoreFilter("9ca4f9de-5a14-4bdf-90e7-b22246d41f55", "bcef0da5-5d96-4532-a4a9-9b95882ac54f"))
      .toBe("store_id.eq.9ca4f9de-5a14-4bdf-90e7-b22246d41f55,and(user_id.eq.bcef0da5-5d96-4532-a4a9-9b95882ac54f,target_page.in.(/my-shifts,/staff-schedule,/schedule))");
  });
});