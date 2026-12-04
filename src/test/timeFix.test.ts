import { describe, expect, it } from "vitest";
import type { TimeEntry } from "@/hooks/useClock";
import { breakMinutes, buildTimeFix, timeSegments, clockInStart, initialOut } from "@/lib/timeFix";
import { summarizeDays } from "@/lib/timeEntries";
const day = "2026-09-22";
const entry = (id: string, type: TimeEntry["type"], hhmm: string): TimeEntry => ({ id, employee_id: "person", type, occurred_at: `${day}T${hhmm}:00+02:00`, source: "clock", store_id: "store", station_id: null, work_site_id: null, legal_entity_id: null, cost_center: null, punch_lat: null, punch_lng: null, punch_accuracy_m: null, distance_m: null, geofence_ok: null, offline_queued: false, synced_at: null, note: null, created_by: null, registered_at: `${day}T08:00:00Z`, correction_kind: null, corrects_entry_id: null });
const standard = [entry("in", "in", "09:02"), entry("b1", "rast_start", "12:00"), entry("b2", "rast_slut", "12:30"), entry("out", "ut", "18:05")];
const work = (rows: { type: TimeEntry["type"]; occurred_at: string }[]) => summarizeDays(rows.map((e, i) => ({ ...entry(String(i), e.type, "00:00"), occurred_at: e.occurred_at }))).reduce((s, d) => s + d.work_seconds / 3600, 0);
describe("gemensam tidrättning", () => {
  it("utan Ut skapas endast In, aldrig rast trots angivna rastminuter", () => {
    const r = buildTimeFix([], [], day, "09:00", "", 30);
    expect(r.ok && r.rows.map(e => e.type)).toEqual(["in"]);
  });
  it("utan Ut skapas inte heller en ny rast vid ändrad instämpling", () => {
    const rows = [entry("in", "in", "09:00")];
    const r = buildTimeFix(rows, rows, day, "09:02", "", 30, "12:00");
    expect(r.ok && r.rows.map(e => e.type)).toEqual(["in"]);
  });
  it("Ut är tomt idag när registrerad Ut saknas", () => {
    expect(initialOut(day, null, "18:00", day)).toBe("");
    expect(initialOut(day, entry("ut", "ut", "17:05").occurred_at, "18:00", day)).toBe("17:05");
    expect(initialOut(day, null, "18:00", "2026-09-23")).toBe("18:00");
  });
  it("Stämpla in använder passerad schemastart, annars nu", () => {
    const now = new Date("2026-09-22T10:00:00+02:00");
    expect(clockInStart(day, "09:00", now)).toBe("09:00");
    expect(clockInStart(day, "11:00", now)).toBe("10:00");
    expect(clockInStart(day, null, now)).toBe("10:00");
  });
  it("09–12 utan rast blir exakt tre timmar", () => {
    const r = buildTimeFix([], [], day, "09:00", "12:00", 0);
    if (r.ok === false) throw Error(r.error);
    expect(r.rows.map((e) => e.type)).toEqual(["in", "ut"]);
    expect(work(r.rows)).toBe(3);
  });
  it("oförändrade tider behåller sekunder, raster och original-ID", () => {
    const rows = standard.map((e) => ({ ...e, occurred_at: e.occurred_at.replace(":00+", ":15+") }));
    const r = buildTimeFix(rows, rows, day, "09:02", "18:05", 30, "12:00");
    if (r.ok === false) throw Error(r.error);
    expect(r.changed).toBe(false);
    expect(r.rows.map((e) => e.id)).toEqual(["in", "b1", "b2", "out"]);
  });
  it("Ingen rast tar bort rastparet i önskat resultat, aldrig In/Ut", () => {
    const r = buildTimeFix(standard, standard, day, "09:02", "18:05", 0, "", true);
    if (r.ok === false) throw Error(r.error);
    expect(r.rows.map((e) => e.id)).toEqual(["in", "out"]);
    expect(work(r.rows)).toBeCloseTo(9.05);
    expect(standard).toHaveLength(4);
  });
  it("stämplar ut ett öppet pass och skapar rastparet automatiskt", () => {
    const rows = [entry("in", "in", "09:00")];
    const r = buildTimeFix(rows, rows, day, "09:00", "18:00", 30);
    if (r.ok === false) throw Error(r.error);
    expect(r.rows.map((e) => e.type)).toEqual(["in", "rast_start", "rast_slut", "ut"]);
    expect(r.rows[0]?.id).toBe("in");
    expect(work(r.rows)).toBe(8.5);
  });
  it("rättar bara valt pass och behåller andra pass och deras raster", () => {
    const a = [entry("a", "in", "09:00"), entry("b", "ut", "12:00")];
    const b = [entry("c", "in", "13:00"), entry("d", "ut", "16:00")];
    const r = buildTimeFix([...a, ...b], a, day, "09:30", "12:00", 0);
    if (r.ok === false) throw Error(r.error);
    expect(timeSegments([...a, ...b])).toHaveLength(2);
    expect(r.rows.filter((e) => e.id === "c" || e.id === "d")).toEqual(b.map(({ id, type, occurred_at }) => ({ id, type, occurred_at })));
    expect(work(r.rows)).toBe(5.5);
  });
  it("bevarar flera raster när totalen inte ändras", () => {
    const rows = [entry("a", "in", "09:00"), entry("b", "rast_start", "11:00"), entry("c", "rast_slut", "11:10"), entry("d", "rast_start", "13:00"), entry("e", "rast_slut", "13:20"), entry("f", "ut", "17:00")];
    const r = buildTimeFix(rows, rows, day, "08:50", "17:00", 30);
    if (r.ok === false) throw Error(r.error);
    expect(breakMinutes(rows)).toBe(30);
    expect(r.rows.filter((e) => e.type.startsWith("rast")).map((e) => e.id)).toEqual(["b", "c", "d", "e"]);
  });
  it("kan ta bort ett felregistrerat pass utan att ändra originalet", () => {
    const r = buildTimeFix(standard, standard, day, "", "", 0);
    if (r.ok === false) throw Error(r.error);
    expect(r.rows).toEqual([]);
    expect(r.changed).toBe(true);
    expect(standard).toHaveLength(4);
  });
  it("Ingen rast tar även bort en ofullständig rast", () => {
    const rows = standard.slice(0, 2);
    const r = buildTimeFix(rows, rows, day, "09:02", "18:05", 0, "", true);
    if (r.ok === false) throw Error(r.error);
    expect(r.rows.map((e) => e.type)).toEqual(["in", "ut"]);
  });
  it("stoppar Ut före In och rast utanför passet", () => {
    expect(buildTimeFix([], [], day, "12:00", "09:00", 0).ok).toBe(false);
    expect(buildTimeFix([], [], day, "09:00", "12:00", 30, "11:50").ok).toBe(false);
    expect(buildTimeFix([], [], day, "09:00", "12:00", -1).ok).toBe(false);
  });
});
