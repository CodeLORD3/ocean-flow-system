import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

const chain = (data: any) => { const c: any = {}; for (const k of ["select", "eq", "neq", "ilike", "in", "is", "not", "gte", "lt", "lte", "limit"]) c[k] = () => c; c.order = () => c; c.then = (r: any) => Promise.resolve({ data, error: null }).then(r); return c; };
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: (t: string) => chain(t === "control_points" ? [{ id: "frys", name: "Frys", unit: "°C", limit_min: null, limit_max: -18 }, { id: "kyl", name: "Kylrum", unit: "°C", limit_min: null, limit_max: 2 }]
    : t === "products" ? [{ id: "p1", name: "Kokta havskräftor", sku: "HAVS-001-K" }] : []),
  rpc: (n: string) => Promise.resolve({ data: n === "haccp_ccp_limits" ? { core_min_c: 75, chill_max_c: 8, chill_max_minutes: 240 } : n === "haccp_store_measurers" ? [{ id: "s1", name: "Mensur K" }, { id: "s1", name: "Mensur K" }] : true, error: null }),
} }));
import { CookJournalForm, LateTemperatures } from "@/components/foodsafety/HaccpLateEntry";

const wrap = (el: any) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{el}</MemoryRouter></QueryClientProvider>);
beforeEach(() => cleanup());

describe("efterregistrering temperaturer (simulerat sparande)", () => {
  it("frys 19,5 sparas som -19.5 med mättid, person och underlag; frys varmare kräver kontrollfråga", async () => {
    const save = vi.fn().mockResolvedValue({ data: [], error: null });
    wrap(<LateTemperatures storeId="st" today="2026-12-11" onSave={save} />);
    await screen.findByRole("textbox", { name: "Värde Frys" });
    fireEvent.change(screen.getByLabelText("Mätdatum"), { target: { value: "2026-12-03" } });
    fireEvent.change(screen.getByLabelText("Klockslag"), { target: { value: "08:15" } });
    await waitFor(() => expect(screen.getByRole("option", { name: "Mensur K" })).toBeTruthy());
    fireEvent.change(screen.getByLabelText("Mätt av"), { target: { value: "s1" } });
    fireEvent.change(screen.getByLabelText("Underlag"), { target: { value: "papperslista vecka 49" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Värde Frys" }), { target: { value: "19,5" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Värde Kylrum" }), { target: { value: "1,6" } });
    fireEvent.click(screen.getByRole("button", { name: "Spara efterregistrering" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0][0]).toEqual({ _store_id: "st", _measured_at: "2026-12-03T07:15:00.000Z", _measured_by: "s1", _basis: "papperslista vecka 49", _values: [{ control_point_id: "frys", value: -19.5 }, { control_point_id: "kyl", value: 1.6 }] });

    fireEvent.change(screen.getByRole("textbox", { name: "Värde Frys" }), { target: { value: "09,5" } });
    fireEvent.click(screen.getByRole("button", { name: "Spara efterregistrering" }));
    expect(await screen.findByText(/Gränsen är .18 °C/)).toBeTruthy();
    expect(save).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Ja, spara som avvikelse" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(save.mock.calls[1][0]._values).toEqual([{ control_point_id: "frys", value: -9.5 }]);
  });
  it("9,5 för frys nekas och sparas inte", async () => {
    const save = vi.fn();
    wrap(<LateTemperatures storeId="st" today="2026-12-11" onSave={save} />);
    fireEvent.change(await screen.findByRole("textbox", { name: "Värde Frys" }), { target: { value: "9,5" } });
    await waitFor(() => expect(screen.getByRole("option", { name: "Mensur K" })).toBeTruthy());
    fireEvent.change(screen.getByLabelText("Mätt av"), { target: { value: "s1" } });
    fireEvent.change(screen.getByLabelText("Underlag"), { target: { value: "papper" } });
    fireEvent.change(screen.getByLabelText("Mätdatum"), { target: { value: "2026-12-03" } });
    fireEvent.click(screen.getByRole("button", { name: "Spara efterregistrering" }));
    expect(await screen.findByText(/två siffror och en decimal/)).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
  });
});

describe("kokjournal (simulerat sparande)", () => {
  it("efterregistrerad sats skickas med blad, tider och underlag", async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    wrap(<CookJournalForm storeId="st" today="2026-12-11" onInsert={insert} />);
    await screen.findByRole("option", { name: /Kokta havskräftor/ });
    const set = (l: string, v: string) => fireEvent.change(screen.getByLabelText(l), { target: { value: v } });
    set("Kokdatum", "2026-12-03"); set("Produkt", "p1"); set("Blad-ID", "O261103-N2VT-08"); set("Sats", "Hink 2"); set("Vikt kg", "12,35");
    set("Koket klart", "08:00"); fireEvent.change(screen.getByRole("textbox", { name: "Kärntemperatur" }), { target: { value: "82" } });
    set("Nedkylning start", "08:10"); set("Nedkylning slut", "11:00"); fireEvent.change(screen.getByRole("textbox", { name: "Sluttemperatur" }), { target: { value: "3,5" } });
    await waitFor(() => expect(screen.getByRole("option", { name: "Mensur K" })).toBeTruthy());
    set("Mätt av", "s1"); set("Underlag kokjournal", "papperskokblad O261103-N2VT-08");
    expect(screen.getAllByText("Efterregistrerad").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Spara sats i kokjournalen" }));
    await waitFor(() => expect(insert).toHaveBeenCalledTimes(1));
    expect(insert.mock.calls[0][0]).toMatchObject({ store_id: "st", cooked_on: "2026-12-03", product_id: "p1", sheet_ref: "O261103-N2VT-08", batch: "Hink 2", weight_kg: 12.4,
      cook_done_at: "2026-12-03T07:00:00.000Z", core_temp_c: 82, chill_start_at: "2026-12-03T07:10:00.000Z", chill_end_at: "2026-12-03T10:00:00.000Z", chill_end_temp_c: 3.5, measured_by: "s1", measured_by_name: "Mensur K", basis: "papperskokblad O261103-N2VT-08", lot_id: null });
  });
  it("efterregistrering utan underlag sparas inte", async () => {
    const insert = vi.fn();
    wrap(<CookJournalForm storeId="st" today="2026-12-11" onInsert={insert} />);
    await screen.findByRole("option", { name: /Kokta havskräftor/ });
    fireEvent.change(screen.getByLabelText("Kokdatum"), { target: { value: "2026-12-03" } });
    fireEvent.change(screen.getByLabelText("Produkt"), { target: { value: "p1" } });
    fireEvent.change(screen.getByLabelText("Blad-ID"), { target: { value: "X1" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Kärntemperatur" }), { target: { value: "82" } });
    await waitFor(() => expect(screen.getByRole("option", { name: "Mensur K" })).toBeTruthy());
    fireEvent.change(screen.getByLabelText("Mätt av"), { target: { value: "s1" } });
    fireEvent.click(screen.getByRole("button", { name: "Spara sats i kokjournalen" }));
    await new Promise(r => setTimeout(r, 50));
    expect(insert).not.toHaveBeenCalled();
  });
});
