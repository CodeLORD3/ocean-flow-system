import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({ idsError: null as Error | null, rows: [] as Record<string, unknown>[] }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  rpc: async () => ({ data: api.idsError ? null : ["anstalld"], error: api.idsError }),
  from: () => {
    const f: Record<string, string> = {};
    const chain: Record<string, unknown> = {};
    for (const m of ["select", "in", "eq", "order"]) chain[m] = () => chain;
    chain.gte = (_c: string, v: string) => { f.from = v; return chain; };
    chain.lte = (_c: string, v: string) => { f.to = v; return chain; };
    chain.range = async () => ({ data: api.rows.filter((r) => String(r.date) >= f.from && String(r.date) <= f.to), error: null });
    return chain;
  },
} }));
vi.mock("@/contexts/StaffAuthContext", () => ({ useStaffAuth: () => ({ user: { id: "u" }, staff: { primary_role: "store_staff", portal_access: ["shop", "production"] } }) }));
vi.mock("@/contexts/SiteContext", () => ({ useSite: () => ({ site: "shop" }) }));
vi.mock("@/hooks/useOwnAbsence", () => ({ useOwnAbsenceMarks: () => ({ marks: new Map(), cancelledByDate: new Map() }) }));
vi.mock("@/hooks/useLiveStaff", () => ({ useLiveStaffDay: () => ({ rows: [], staffById: new Map(), isLoading: false }) }));
vi.mock("@/hooks/useStaffKpi", () => ({ useStaffKpi: () => ({ totals: null }) }));
vi.mock("@/hooks/useLegalEntities", () => ({ useLegalEntities: () => ({ data: [] }) }));
vi.mock("@/hooks/useCanEditStamps", () => ({ useCanEditStamps: () => false }));
vi.mock("@/components/staff/StaffModuleNav", () => ({ StaffModuleNav: () => null }));
vi.mock("@/components/staff/ShiftColleagues", () => ({ ShiftColleaguesPanel: () => null }));
vi.mock("@/components/staff/ManualClockIn", () => ({ ManualClockInPanel: () => null }));
vi.mock("@/components/staff/ForgottenClockOut", () => ({ ForgottenClockOutList: () => null }));
import { MemoryRouter } from "react-router-dom";
import PersonalHub from "@/pages/PersonalHub";

const pass = (id: string, date: string, start: string, end: string, store: string) => ({
  id, date, start_time: start, end_time: end, store_id: store, status: "published", stores: { name: store },
});
const show = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><PersonalHub /></MemoryRouter></QueryClientProvider>);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-28T12:00:00+01:00") });
  api.idsError = null;
  api.rows = [
    pass("a", "2026-12-29", "08:30:00", "14:00:00", "Produktionen"),
    pass("b", "2026-12-30", "08:30:00", "14:00:00", "Produktionen"),
    pass("c", "2026-12-31", "08:00:00", "14:30:00", "Fiskskaldjur Amhult"),
  ];
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("Startsidan för anställda", () => {
  it("visar kommande pass i båda arbetsplatserna även när dagen saknar pass", async () => {
    show();
    const upcoming = await screen.findByRole("region", { name: /kommande pass/ });
    await vi.waitFor(() => expect(upcoming.querySelectorAll("li")).toHaveLength(3));
    expect(upcoming.textContent).toContain("Produktionen");
    expect(upcoming.textContent).toContain("Fiskskaldjur Amhult");
    expect(screen.getByRole("region", { name: "Dina pass idag" }).textContent).toContain("Inga publicerade pass.");
  });
  it("visar ett fel, inte inga pass, när kopplingen till anställningen inte kan läsas", async () => {
    api.idsError = new Error("timeout");
    show();
    expect(await screen.findAllByRole("alert")).toHaveLength(2);
    expect(screen.queryByText("Inga publicerade pass.")).toBeNull();
  });
});
