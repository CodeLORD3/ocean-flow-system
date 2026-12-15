import { describe, expect, it } from "vitest";
import { julFromDate, selectJulOrders, type JulOrder } from "@/lib/julOrders";
import { canAccessRoute } from "@/lib/pageAccess";

const order = (id: string, date: string | null, status = "Ny", name = "Amhult"): JulOrder => ({
  id, desired_delivery_date: date, status, stores: { name }, order_week: "51", shop_order_lines: [{ count: 3 }],
});

describe("Jul orders", () => {
  it("includes yesterday and future dates for each requested status", () => {
    expect(selectJulOrders([order("1", "2026-12-14"), order("2", "2026-12-15", "Pågående"),
      order("3", "2027-01-02", "Packad")], "2026-12-14").map(o => o.id)).toEqual(["1", "2", "3"]);
  });
  it("excludes older dates and missing desired dates", () => {
    expect(selectJulOrders([order("1", "2026-12-13"), order("2", null)], "2026-12-14")).toEqual([]);
  });
  it.each(["Öppen", "Skickad", "Levererad", "Avbruten"])("excludes %s", status => {
    expect(selectJulOrders([order("1", "2026-12-15", status)], "2026-12-14")).toEqual([]);
  });
  it("sorts by delivery date then Swedish store name without mutating input", () => {
    const input = [order("3", "2026-12-16"), order("2", "2026-12-15", "Ny", "Öckerö"), order("1", "2026-12-15")];
    expect(selectJulOrders(input, "2026-12-14").map(o => o.id)).toEqual(["1", "2", "3"]);
    expect(input[0].id).toBe("3");
  });
  it("uses Stockholm day at the UTC midnight boundary in winter", () => {
    expect(julFromDate(new Date("2026-12-14T23:30:00Z"))).toBe("2026-12-14");
  });
  it("uses Stockholm day in summer across a month boundary", () => {
    expect(julFromDate(new Date("2026-06-30T22:30:00Z"))).toBe("2026-06-30");
  });
  it.each(["shop", "production", "wholesale"] as const)("has label access only in %s", site => {
    expect(canAccessRoute(site, "/jul")).toBe(canAccessRoute(site, "/etiketter"));
    expect(canAccessRoute(site, "/jul")).toBe(site !== "shop");
  });
});