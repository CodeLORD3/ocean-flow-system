import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { buildEntries, type CoProductRow } from "@/lib/customerOrderTotals";

const NOW = new Date();
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm" }).format(NOW);
const products = new Map<string, CoProductRow>([["p1", { id: "p1", name: "Senapssill, 300 g", unit: "st", category: "Sillar", is_production_item: true }]]);
const live = buildEntries(
  [{ id: "o1", order_number: "KB-1001", store_id: "a", wanted_date: today, wanted_time: "14:30:00", status: "ny", created_at: NOW.toISOString() }],
  [
    { id: "l1", customer_order_id: "o1", product_id: "p1", quantity_ordered: 4, unit: "st", pack_status: "opackad" },
    { id: "l2", customer_order_id: "o1", product_id: null, free_text_name: "Webbsill", quantity_ordered: 2, unit: "st", pack_status: "opackad" },
  ], products, NOW);
const data = { ...live, shopLines: [{ store_id: "a", order_status: "Ny", line_status: null, product_id: "p1", quantity_ordered: 3, delivery_date: today, desired_delivery_date: today }] };

vi.mock("@/hooks/useLiveCustomerOrderTotals", () => ({ useLiveCustomerOrderTotals: () => ({ data, isLoading: false, error: null, connected: true, fetchedAt: NOW, refetch: vi.fn() }) }));
vi.mock("@/hooks/useStores", () => ({ useStores: () => ({ data: [{ id: "a", name: "Butik Amhult" }] }) }));
vi.mock("@/contexts/ActiveUserContext", () => ({ useActiveUser: () => ({ activeUser: { id: "u1" } }) }));

import { LiveCustomerOrdersStrip } from "@/components/orders/LiveCustomerOrdersStrip";
import { LiveCustomerOrdersTab } from "@/components/orders/LiveCustomerOrdersTab";
import { LiveCustomerOrdersCard } from "@/components/orders/LiveCustomerOrdersCard";
import { LIVE_CO_DEFAULTS, useLiveCoState } from "@/components/orders/liveCustomerOrdersState";

beforeEach(() => { localStorage.clear(); useLiveCoState.setState({ filters: LIVE_CO_DEFAULTS }); });

describe("kundbeställningar live på Ordrar från butiker", () => {
  it("remsan visar nya sedan du tittade och nollas när fliken öppnats", () => {
    const onOpen = vi.fn();
    const { container, unmount } = render(<LiveCustomerOrdersStrip onOpen={onOpen} />);
    expect(container.textContent).toContain("1 nya sedan du tittade");
    expect(container.textContent).toContain("Live");
    expect(container.textContent).not.toMatch(/—|–/);
    fireEvent.click(screen.getByRole("button", { name: "Visa total" }));
    expect(onOpen).toHaveBeenCalled();
    unmount();
    render(<LiveCustomerOrdersTab />).unmount();
    expect(render(<LiveCustomerOrdersStrip onOpen={onOpen} />).container.textContent).toContain("0 nya sedan du tittade");
  });

  it("fliken visar varor per dag, okopplade rader och underliggande beställningar utan kunduppgifter", () => {
    const { container } = render(<LiveCustomerOrdersTab />);
    expect(container.textContent).toContain("Senapssill, 300 g");
    expect(container.textContent).toContain("Webbvaror utan produktkoppling");
    expect(container.textContent).toContain("Ej kopplad");
    fireEvent.click(screen.getAllByRole("button", { expanded: false }).find((b) => b.textContent?.includes("Senapssill"))!);
    expect(container.textContent).toContain("KB-1001");
    expect(container.textContent).toContain("14:30");
  });

  it("Hela perioden visar täckning och Kan inte stämmas av för okopplad vara", () => {
    useLiveCoState.setState({ filters: { ...LIVE_CO_DEFAULTS, mode: "period" } });
    const { container } = render(<LiveCustomerOrdersTab />);
    expect(container.textContent).toContain("Saknas i butikens order");
    expect(container.textContent).toContain("Kan inte stämmas av");
  });

  it("kortet visar produktionens varor och okopplade, och öppnar fliken med rätt filter", () => {
    const onOpen = vi.fn();
    const { container } = render(<LiveCustomerOrdersCard kind="purchase" onOpen={onOpen} />);
    expect(container.textContent).not.toContain("Senapssill");
    expect(container.textContent).toContain("Webbsill");
    fireEvent.click(screen.getByRole("button", { name: "Öppna i fliken Kundbeställningar" }));
    expect(onOpen).toHaveBeenCalled();
    expect(useLiveCoState.getState().filters).toMatchObject({ kind: "purchase", mode: "period", period: "7d" });
    fireEvent.click(screen.getByRole("button", { expanded: true }));
    expect(container.textContent).not.toContain("Webbsill");
  });
});
