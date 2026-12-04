import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { previewStamp, saveSingleStamp, saveStamp } from "@/lib/manualStampRetro";

const payload = { employee_id: "employee", store_id: "store", rows: [
  { type: "in", occurred_at: "2026-09-22T09:00:00+02:00" },
  { type: "ut", occurred_at: "2026-09-22T12:00:00+02:00" },
] };
const preview = { token: "verified-basis", changes: [{ employee_id: "employee", day: "2026-09-22", paid: true,
  period: "2026-10", before: { minutes: 0, break: 0 }, after: { minutes: 180, break: 0 }, hours_diff: 3, amount_diff: 330, ob_diff: {} }] };

beforeEach(() => { rpc.mockReset(); vi.restoreAllMocks(); });

describe("manuell stämpling och efterjustering", () => {
  it("hämtar den serverberäknade tre-timmarsjusteringen utan att skriva direkt till journalen", async () => {
    rpc.mockResolvedValue({ data: preview, error: null });
    expect(await previewStamp("clock_in", payload, "Glömd instämpling")).toEqual(preview);
    expect(rpc).toHaveBeenCalledWith("preview_manual_stamp", { _operation: "clock_in", _payload: payload, _note: "Glömd instämpling" });
  });
  it("skickar bekräftelsen för exakt det förhandsgranskade underlaget", async () => {
    rpc.mockResolvedValue({ data: 2, error: null });
    expect(await saveStamp("clock_in", payload, "Glömd instämpling", preview.token)).toBe(2);
    expect(rpc).toHaveBeenCalledWith("save_manual_stamp", { _operation: "clock_in", _payload: payload, _note: "Glömd instämpling", _preview_token: "verified-basis" });
  });
  it("sparar ingenting i äldre rättelsedialog när Caisa avböjer efterjusteringen", async () => {
    rpc.mockResolvedValueOnce({ data: preview, error: null });
    vi.spyOn(window, "confirm").mockReturnValue(false);
    await expect(saveSingleStamp(payload, "Orsak")).rejects.toThrow("Ingen stämpling sparades");
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("låter serverns behörighetsstopp stoppa sparandet också", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: new Error("Behörighet saknas") });
    await expect(saveSingleStamp(payload, "Orsak")).rejects.toThrow("Behörighet saknas");
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});