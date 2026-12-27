import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SelfPunchCard } from "@/components/staff/SelfPunchCard";
vi.mock("@/lib/staffI18n", () => ({ useStaffT: () => ({ t: (key: string) => key, lang: "sv", dir: "ltr" }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

function setup(optional: boolean, denied: boolean) {
  const geo = vi.fn((ok, fail) => denied ? fail({ code: 1, PERMISSION_DENIED: 1 }) : ok({ coords: { latitude: 57.7087438, longitude: 11.7754653, accuracy: 10 } }));
  vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: geo } });
  const calls: Record<string, unknown>[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_url, init) => {
    const body = JSON.parse(init.body); calls.push(body);
    return new Response(JSON.stringify(body.mode === "lookup" ? { status: "found", employee: { first_name: "Meja" }, last_type: null, suggested_action: "in", requires_location: true, location_optional: optional } : { entry: { occurred_at: "2026-12-27T12:00:00Z" } }), { status: 200 });
  }));
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><SelfPunchCard /></QueryClientProvider>);
  return { geo, calls };
}
describe("mobilkortets platsval", () => {
  it("begär position och skickar den för arbetsplatsval", async () => {
    const { geo, calls } = setup(true, false);
    fireEvent.click(await screen.findByRole("button", { name: /^meny\.in$/ }));
    await waitFor(() => expect(calls.some((b) => b.mode === "punch")).toBe(true));
    expect(geo).toHaveBeenCalledOnce();
    expect(calls.find((b) => b.mode === "punch")).toMatchObject({ punch_lat: 57.7087438, punch_lng: 11.7754653 });
  });
  it("nekad position skickar punch utan position endast när servern tillåter reserv", async () => {
    const { calls } = setup(true, true);
    fireEvent.click(await screen.findByRole("button", { name: /^meny\.in$/ }));
    await waitFor(() => expect(calls.some((b) => b.mode === "punch")).toBe(true));
    expect(calls.find((b) => b.mode === "punch")).not.toHaveProperty("punch_lat");
  });
  it("pass med platskrav får inte kringgå nekad position", async () => {
    const { calls } = setup(false, true);
    fireEvent.click(await screen.findByRole("button", { name: /^meny\.in$/ }));
    expect(await screen.findByRole("status")).toHaveTextContent("meny.location_denied");
    expect(calls.filter((b) => b.mode === "punch")).toHaveLength(0);
  });
});

describe("mobilkortet efter automatisk utstämpling", () => {
  it("föreslår Ut med förklaring och skickar ut, inte in", async () => {
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: vi.fn((ok) => ok({ coords: { latitude: 57.7, longitude: 11.7, accuracy: 10 } })) } });
    const calls: Record<string, unknown>[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_url, init) => {
      const body = JSON.parse(init.body); calls.push(body);
      return new Response(JSON.stringify(body.mode === "lookup" ? { status: "found", employee: { first_name: "Mensur" }, last_type: "ut", suggested_action: "ut", auto_closed_at: "2026-12-22T17:54:00Z", requires_location: false } : { entry: { occurred_at: "2026-12-22T19:22:00Z" } }), { status: 200 });
    }));
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><SelfPunchCard /></QueryClientProvider>);
    expect(await screen.findByText(/meny\.auto_out/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^meny\.ut$/ }));
    await waitFor(() => expect(calls.some((b) => b.mode === "punch")).toBe(true));
    expect(calls.find((b) => b.mode === "punch")).toMatchObject({ action: "ut" });
  });
});

