import { describe, expect, it } from "vitest";
import { applyToSelected, assessCookBatch, enteredAfterSigning, iceTestApproved, isLateEntry, lateMeasuredAt, chillStartAt, chillEndAt } from "@/lib/haccpLateEntry";
import { haccpCookJournalMark, haccpRecordMark } from "@/lib/haccpExport";

const L = { core_min_c: 75, chill_max_c: 8, chill_max_minutes: 240 };

describe("isvattentest, gräns 0,5 °C (Baldvin 2026-12-11)", () => {
  it("godkänt inom 0,5 från 0", () => { expect(iceTestApproved(0.5)).toBe(true); expect(iceTestApproved(-0.5)).toBe(true); expect(iceTestApproved(0)).toBe(true); });
  it("inte godkänt utanför", () => { expect(iceTestApproved(0.6)).toBe(false); expect(iceTestApproved(-1.8)).toBe(false); });
});

describe("efterregistrering", () => {
  it("framtida tid nekas", () => { expect(() => lateMeasuredAt("2026-12-11", "16:00", new Date("2026-12-11T14:00:00Z"))).toThrow(/framtiden/); });
  it("svensk tid blir rätt UTC", () => { expect(lateMeasuredAt("2026-12-03", "08:15", new Date("2026-12-11T14:00:00Z"))).toBe("2026-12-03T07:15:00.000Z"); });
  it("införd senare dag är efterregistrerad, samma dag inte", () => {
    expect(isLateEntry("2026-12-03", "2026-12-11T14:00:00Z")).toBe(true);
    expect(isLateEntry("2026-12-11", "2026-12-11T14:00:00Z")).toBe(false);
  });
  it("efter signering", () => {
    expect(enteredAfterSigning("2026-12-11T14:00:00Z", "2026-12-03T17:00:00Z")).toBe(true);
    expect(enteredAfterSigning("2026-12-03T16:00:00Z", "2026-12-03T17:00:00Z")).toBe(false);
  });
  const mins = (a: string, b: string) => (new Date(b).getTime() - new Date(a).getTime()) / 60000;
  it("koket klart 12:30, start 12:30, slut 16:10 ger 220 minuter samma dag", () => {
    const s = chillStartAt("2026-12-03", "12:30", "12:30"); expect(s).toBe("2026-12-03T11:30:00.000Z"); expect(mins(s, chillEndAt(s, "16:10"))).toBe(220);
  });
  it("koket klart 23:10, start 23:30, slut 02:30 ger 180 minuter över midnatt", () => {
    const s = chillStartAt("2026-12-03", "23:10", "23:30"); const e = chillEndAt(s, "02:30"); expect(mins(s, e)).toBe(180); expect(e).toBe("2026-12-04T01:30:00.000Z");
  });
  it("koket klart 23:50, start 00:05 ger start nästa dygn", () => { expect(chillStartAt("2026-12-03", "23:50", "00:05")).toBe("2026-12-03T23:05:00.000Z"); });
  it("slut samma klockslag som start är fel", () => { expect(() => chillEndAt(chillStartAt("2026-12-03", "12:30", "12:30"), "12:30")).toThrow("Nedkylningens slut måste vara efter starten"); });
});

describe("kokjournal bedöms mot gränserna", () => {
  const chill = (s: string, e: string, t: number) => ({ startIso: s, endIso: e, endTempC: t });
  it("godkänd sats", () => { expect(assessCookBatch(L, 82, chill("2026-12-03T08:00:00Z", "2026-12-03T11:00:00Z", 3.5)).ok).toBe(true); });
  it("kärna under 75", () => { expect(assessCookBatch(L, 74.9, null).ok).toBe(false); });
  it("för varm eller för lång nedkylning", () => {
    expect(assessCookBatch(L, 80, chill("2026-12-03T08:00:00Z", "2026-12-03T11:00:00Z", 8.1)).ok).toBe(false);
    expect(assessCookBatch(L, 80, chill("2026-12-03T08:00:00Z", "2026-12-03T11:00:00Z", 8)).ok).toBe(true);
    const r = assessCookBatch(L, 80, chill("2026-12-03T08:00:00Z", "2026-12-03T12:01:00Z", 3));
    expect(r.ok).toBe(false); expect(r.minutes).toBe(241);
  });
});

describe("avvikelser och export", () => {
  it("kopierar text till markerade rader bara", () => {
    const d = { a: { root_cause: "" }, b: { root_cause: "x" }, c: { root_cause: "y" } };
    const n = applyToSelected(d, ["a", "b"], "root_cause", "Dörr öppen");
    expect(n.a.root_cause).toBe("Dörr öppen"); expect(n.b.root_cause).toBe("Dörr öppen"); expect(n.c.root_cause).toBe("y");
  });
  it("exportmarkering visar efterregistrerad med underlag, vanlig mätning tom", () => {
    expect(haccpRecordMark({ entered_at: "2026-12-11T14:00:00Z", measured_by_name: "Mensur", entered_by_name: "Baldvin Ahlander", entry_basis: "papperslista" })).toMatch(/^Efterregistrerad \(mätt av Mensur, införd 2026-12-11 15:00 av Baldvin Ahlander, underlag papperslista\)$/);
    expect(haccpRecordMark({ entered_at: null })).toBe("");
    expect(haccpCookJournalMark({ is_late: false, entered_at: "2026-12-11T14:00:00Z", measured_by_name: "A" })).not.toMatch(/Efterregistrerad/);
    expect(haccpCookJournalMark({ is_late: true, entered_at: "2026-12-11T14:00:00Z", measured_by_name: "A", basis: "O261103-N2VT-08" })).toMatch(/Efterregistrerad.*O261103-N2VT-08/);
  });
});
