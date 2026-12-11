import { describe, it, expect, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { haccpControlRows, haccpLimitText, haccpCleaningRows, haccpSectionReviewRows, haccpDeviationBlocks, haccpIceTestRows, staffNameMap } from "@/lib/haccpExport";

const at = "2026-12-10T08:00:00Z";
describe("HACCP-utdragets rader", () => {
  it("skriver Ja och Nej och delar avsnitten", () => {
    const r = haccpControlRows([
      { measured_at: at, value_bool: true, point: { name: "Golvbrunnar rengjorda" } },
      { measured_at: at, value_bool: false, point: { name: "Kylrum rengjort" } },
      { measured_at: at, value_numeric: -19.5, point: { name: "Frys", unit: "°C", limit_max: -18 }, measuredByLabel: "Mensur Mehamed", instrumentName: "Termometer 1" },
    ]);
    expect(r.other.map(x => x[2])).toEqual(["Ja", "Nej"]);
    expect(r.other[0][3]).toBe("");
    expect(r.temperature[0][2]).toBe("-19,5 °C");
    expect(r.temperature[0][3]).toBe("högst -18,0");
    expect(r.temperature[0][5]).toBe("Mensur Mehamed");
    expect(r.temperature[0][6]).toBe("Termometer 1");
  });
  it("gränstexter", () => {
    expect(haccpLimitText({ limit_min: 2 })).toBe("lägst 2,0");
    expect(haccpLimitText({ limit_min: 0, limit_max: 4 })).toBe("0,0 till 4,0");
  });
  it("namn slås upp på staff.id och användar-id", () => {
    const m = staffNameMap([{ id: "s1", user_id: "u1", first_name: "Keven", last_name: "Bekit" }]);
    expect(m.get("s1")).toBe("Keven Bekit"); expect(m.get("u1")).toBe("Keven Bekit");
  });
  it("ångrad städsignering visas", () => {
    const [row] = haccpCleaningRows([{ dag: "2026-12-10", staff_name: "Maebel Hassen", signed_at: at, undone_at: "2026-12-10T09:00:00Z", undone_by_name: "Baldvin Ahlander" }]);
    expect(row[3]).toBe("Ångrad 2026-12-10 10:00 av Baldvin Ahlander");
  });
  it("granskning per avsnitt och återöppning", () => {
    const rows = haccpSectionReviewRows([{ day: "2026-12-10", sections: { rengoring: { reviewed: false }, temperatur: { reviewed: true, reviewed_by_name: "Irma Pahne", reviewed_at: at, comment: "OK" } }, reopen_log: [{ name: "Baldvin Ahlander", at, reason: "Fel värde" }] }]);
    expect(rows[0]).toEqual(["2026-12-10", "Temperatur (OPRP 2)", "Ja", "Irma Pahne", "2026-12-10 09:00", "OK"]);
    expect(rows[1].slice(1, 3)).toEqual(["Rengöring (OPRP 3)", "Nej"]);
    expect(rows[2][5]).toBe("Skäl: Fel värde");
  });
  it("avvikelse med grundorsak och verifiering", () => {
    const [b] = haccpDeviationBlocks([{ created_at: at, title: "Frys", root_cause: "Dörr öppen", verification: "Ny mätning -19,0", responsibleLabel: "Irma Pahne" }]);
    const f = Object.fromEntries(b.fields);
    expect(f["Grundorsak"]).toBe("Dörr öppen"); expect(f["Verifiering"]).toBe("Ny mätning -19,0"); expect(f["Ansvarig"]).toBe("Irma Pahne");
  });
  it("isvattentest med tecken", () => {
    expect(haccpIceTestRows([{ tested_on: "2026-12-05", reading_c: -0.3, approved: true, created_at: at }])[0][2]).toBe("-0,3");
  });
});
