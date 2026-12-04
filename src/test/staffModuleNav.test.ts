import { describe, expect, it } from "vitest";
import { staffItemOf, staffSectionOf, staffSectionsForSite } from "@/lib/staffModuleNav";
import { canOpenStaffPage } from "@/lib/staffModuleAccess";

const sites = ["wholesale", "shop", "production"] as const;
const widest = () =>
  sites.map((s) => staffSectionsForSite(s, "admin")).sort((a, b) => b.flatMap((x) => x.items).length - a.flatMap((x) => x.items).length)[0];

describe("Efterstämplingar – befintlig tillåtelselista", () => {
  it("nekar sidan utan tillåtelselistan även för admin och chef", () => {
    for (const level of ["employee", "manager", "admin"] as const) {
      expect(canOpenStaffPage(level, "/efterstamplingar", false)).toBe(false);
      for (const site of sites) {
        expect(staffSectionOf(staffSectionsForSite(site, level, false), "/efterstamplingar")).toBeNull();
      }
    }
  });
  it("tillåtelselistan öppnar den egna sidan i alla tre portaler", () => {
    for (const level of ["employee", "manager", "admin"] as const) {
      expect(canOpenStaffPage(level, "/efterstamplingar", true)).toBe(true);
      for (const site of sites) {
        expect(staffSectionOf(staffSectionsForSite(site, level, true), "/efterstamplingar")?.key).toBe("efterstamplingar");
      }
    }
  });
  it("tillåtelselistan ger inte en vanlig anställd tillgång till lön eller andra stämplingssidor", () => {
    expect(canOpenStaffPage("employee", "/payroll-review", true)).toBe(false);
    expect(canOpenStaffPage("employee", "/time-entries", true)).toBe(false);
  });
  it("efterstämplingar är en direkt toppflik efter Personal, inte en vy under Tider", () => {
    const sections = staffSectionsForSite("wholesale", "admin", true);
    const index = sections.findIndex((s) => s.key === "personal");
    expect(sections[index + 1]?.key).toBe("efterstamplingar");
    expect(sections[index + 1]?.direct).toBe(true);
    expect(sections[index + 1]?.url).toBe("/efterstamplingar");
    expect(sections.find((s) => s.key === "tider")?.items.some((i) => i.url === "/efterstamplingar")).toBe(false);
  });
});

describe("Personal & Schema – färre menyer", () => {
  it("admin har högst tio menyval", () => {
    expect(widest().flatMap((s) => s.items).length).toBeLessThanOrEqual(10);
  });
  it("Min profil ligger inte i personalmenyn", () => {
    expect(widest().flatMap((s) => s.items).some((i) => i.views.some((v) => v.url === "/profile"))).toBe(false);
  });
  it("Planering och Månad hör till menyvalet Schema", () => {
    const sections = widest();
    const section = staffSectionOf(sections, "/schedule-planner");
    expect(section?.key).toBe("schema");
    expect(staffItemOf(section, "/schedule")?.title).toBe("Schema");
  });
  it("Attest nås inifrån Granska lön", () => {
    const sections = widest();
    expect(staffItemOf(staffSectionOf(sections, "/attestations"), "/attestations")?.title).toBe("Granska lön");
  });
});
