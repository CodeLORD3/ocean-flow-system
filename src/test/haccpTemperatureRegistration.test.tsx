import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HaccpRegistration } from "@/components/foodsafety/HaccpRegistration";
import FoodSafety from "@/pages/FoodSafety";
import { MemoryRouter } from "react-router-dom";

const mocks = vi.hoisted(() => ({ save: vi.fn(), update: vi.fn(), limits: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => table === "control_points"
  ? { select: () => ({ eq: () => ({ single: mocks.limits }) }) }
  : { update: mocks.update } } }));
vi.mock("@/hooks/useFoodSafety", async importOriginal => {
  const original = await importOriginal<typeof import("@/hooks/useFoodSafety")>();
  const mutation = () => ({ mutateAsync: mocks.save, isPending: false });
  return { ...original, useRegisterMeasurement: mutation,
    useControlPoints: () => ({ data: [{ id: "freezer", name: "Frys", unit: "°C", limit_min: null, limit_max: -18, category: "temperatur", frequency: "dagligen" }] }),
    useTodaysRecords: () => ({ data: [] }), useDeviations: () => ({ data: [] }), useComplianceRequirements: () => ({ data: [] }),
    useInstruments: () => ({ data: [] }), useControlTrend: () => ({ data: [] }),
    useSaveControlPoint: mutation, useSaveDeviation: mutation, useSaveInstrument: mutation, useSaveRequirement: mutation,
    useSeedBaseline: mutation, useSeedLocationTemperaturePoints: mutation };
});
vi.mock("@/hooks/useRegisterChilling", () => ({ useRegisterChilling: () => ({ mutateAsync: mocks.save }) }));
vi.mock("@/hooks/useRegisterCooking", () => ({ useRegisterCooking: () => ({ mutateAsync: mocks.save }) }));
vi.mock("@/lib/unsavedChanges", () => ({ useUnsavedChanges: () => {} }));
vi.mock("@/components/foodsafety/ChillingPanel", () => ({ default: () => null }));
vi.mock("@/components/foodsafety/AbpPanel", () => ({ default: () => null }));
vi.mock("@/components/foodsafety/BivalveDueList", () => ({ default: () => null }));

function mount(journal: boolean, receiving = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter>{journal
    ? <HaccpRegistration section={receiving ? "mottagning" : "temperatur"} row={receiving ? { lot_id: "lot" } : { control_point_id: "freezer" }} onSaved={() => {}} />
    : <FoodSafety />}</MemoryRouter></QueryClientProvider>);
  return { field: () => screen.getByRole("textbox", { name: journal ? "Temperatur" : "Mätvärde Frys" }),
    save: () => screen.getByRole("button", { name: journal ? /^Registrera temperatur$/ : /^Spara$/ }) };
}

beforeEach(() => { cleanup(); vi.clearAllMocks(); mocks.limits.mockResolvedValue({ data: { limit_min: null, limit_max: -18 }, error: null }); mocks.save.mockResolvedValue({ status: "avvikelse" }); });

describe.each([true, false])("fryspunkt i journal=%s", journal => {
  it("19,5 sparas som -19.5 utan kontrollfråga", async () => {
    const ui = mount(journal);
    await waitFor(() => expect(ui.field()).not.toBeDisabled());
    fireEvent.change(ui.field(), { target: { value: "19,5" } }); fireEvent.click(ui.save());
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
    expect(mocks.save.mock.calls[0][0]).toMatchObject({ controlPointId: "freezer", valueNumeric: -19.5 });
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
  it("nekar 9,5 utan anrop till sparandet", async () => {
    const ui = mount(journal);
    await waitFor(() => expect(ui.field()).not.toBeDisabled());
    fireEvent.change(ui.field(), { target: { value: "9,5" } }); fireEvent.click(ui.save());
    expect(screen.getByRole("alert")).toBeInTheDocument(); expect(mocks.save).not.toHaveBeenCalled();
  });
  it("09,5 väntar på uttrycklig bekräftelse, Rätta sparar inget", async () => {
    const ui = mount(journal);
    await waitFor(() => expect(ui.field()).not.toBeDisabled());
    fireEvent.change(ui.field(), { target: { value: "09,5" } }); fireEvent.click(ui.save());
    expect(screen.getByRole("alertdialog")).toBeInTheDocument(); expect(mocks.save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /^Rätta$/ })); expect(mocks.save).not.toHaveBeenCalled();
    fireEvent.click(ui.save()); fireEvent.click(screen.getByRole("button", { name: "Ja, spara som avvikelse" }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
    expect(mocks.save.mock.calls[0][0]).toMatchObject({ controlPointId: "freezer", valueNumeric: -9.5 });
  });
  it("ett inklistrat minus ger -19.5 och kan växlas till plus med kontrollfråga", async () => {
    const ui = mount(journal);
    await waitFor(() => expect(ui.field()).not.toBeDisabled());
    fireEvent.change(ui.field(), { target: { value: "−19,5" } });
    fireEvent.click(screen.getByRole("button", { name: "Tecken minus, byt till plus" }));
    fireEvent.click(ui.save()); expect(screen.getByRole("alertdialog")).toBeInTheDocument(); expect(mocks.save).not.toHaveBeenCalled();
  });
});

it("mottagning börjar med plus och kan ändras till minus utan frysformatkrav", () => {
  const ui = mount(true, true);
  fireEvent.click(screen.getByRole("button", { name: "Tecken plus, byt till minus" }));
  fireEvent.change(ui.field(), { target: { value: "9,5" } });
  expect(screen.getByText("Sparas som minus 9,5 °C")).toBeInTheDocument();
  expect(mocks.save).not.toHaveBeenCalled(); expect(mocks.update).not.toHaveBeenCalled();
});

it("saknade gränser stoppar registrering i journalen", async () => {
  mocks.limits.mockResolvedValue({ data: null, error: new Error("nekad läsning") });
  const ui = mount(true);
  await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
  expect(ui.save()).toBeDisabled(); expect(mocks.save).not.toHaveBeenCalled();
});