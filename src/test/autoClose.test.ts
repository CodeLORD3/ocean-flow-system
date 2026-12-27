import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { autoCloseToCorrect, isAutoCloseOut, staffShiftCloseAllowed } from "../../supabase/functions/_shared/autoClose";

const now = new Date("2026-12-22T19:30:00Z").getTime();
const auto = { id: "a", type: "ut", occurred_at: "2026-12-22T17:54:00Z", note: "Automatiskt avslutad efter 16 timmar — kontrollera i attestkön" };

describe("tryck på klockan efter automatisk utstämpling", () => {
  it("automatisk utstämpling inom 4 timmar ska rättas med Ut, även äldre 12-timmarsrader", () => {
    expect(autoCloseToCorrect(auto, now)?.id).toBe("a");
    expect(autoCloseToCorrect({ ...auto, note: "Automatiskt avslutad efter 12 timmar — kontrollera i attestkön" }, now)?.id).toBe("a");
  });
  it("äldre än 4 timmar är en ny arbetsdag och ger vanlig instämpling", () => {
    expect(autoCloseToCorrect(auto, new Date("2026-12-22T21:55:00Z").getTime())).toBeNull();
    expect(autoCloseToCorrect(auto, new Date("2026-12-22T21:54:00Z").getTime())?.id).toBe("a");
  });
  it("vanlig utstämpling, redan rättad rad och automatiskt avslutad rast rörs inte", () => {
    expect(isAutoCloseOut({ ...auto, note: "Mobilstämpling (egen inloggning)" })).toBe(false);
    expect(isAutoCloseOut({ ...auto, note: null })).toBe(false);
    expect(isAutoCloseOut({ ...auto, corrects_entry_id: "x", correction_kind: "replace" })).toBe(false);
    expect(isAutoCloseOut({ ...auto, type: "rast_slut", note: "Automatiskt avslutad rast efter glömd utstämpling" })).toBe(false);
    expect(autoCloseToCorrect(null, now)).toBeNull();
  });
});

describe("nattjobbet stänger ingen som fortfarande arbetar", () => {
  const startOfToday = new Date("2026-06-15T22:00:00Z"); // 00:00 svensk sommartid
  const at = new Date("2026-06-15T22:05:00Z").getTime();
  it("pass som börjat i går men stått öppet under 16 timmar lämnas", () => {
    expect(staffShiftCloseAllowed({ clockedInAt: "2026-06-15T07:00:00Z", startOfToday, now: at, journalOpen: false })).toBe(false);
  });
  it("pass över 16 timmar stängs bara när stämpeljournalen inte längre är öppen", () => {
    const base = { clockedInAt: "2026-06-15T05:00:00Z", startOfToday, now: at };
    expect(staffShiftCloseAllowed({ ...base, journalOpen: true })).toBe(false);
    expect(staffShiftCloseAllowed({ ...base, journalOpen: false })).toBe(true);
  });
  it("dagens pass stängs aldrig", () => {
    expect(staffShiftCloseAllowed({ clockedInAt: "2026-06-15T22:01:00Z", startOfToday, now: at + 20 * 3600_000, journalOpen: false })).toBe(false);
  });
});

describe("databasregeln för automatisk utstämpling", () => {
  const dir = "drizzle/migrations";
  const file = readdirSync(dir).filter((f) => f.endsWith("auto_close_16h_and_shift_guard.sql"))[0];
  const sql = readFileSync(`${dir}/${file}`, "utf8");
  it("16 timmar från instämpling och 2 timmar efter publicerat pass", () => {
    expect(sql).toContain("limit_at := in_at + interval '16 hours'");
    expect(sql).toContain("s.status = 'published'");
    expect(sql).toContain("now() < shift_end + interval '2 hours' THEN CONTINUE");
    expect(sql).not.toContain("interval '12 hours'");
  });
  it("anteckningen behåller hänvisningen till attestkön och känns igen av Personalkollen-importen", () => {
    expect(sql).toContain("'Automatiskt avslutad efter ' || hours_open || ' timmar — kontrollera i attestkön'");
    expect(sql.match(/LIKE 'Automatiskt avslutad efter % timmar%'/g)).toHaveLength(2);
    expect(sql).not.toContain("efter 12 timmar");
  });
});
