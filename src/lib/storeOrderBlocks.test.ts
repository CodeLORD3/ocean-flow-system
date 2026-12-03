import { describe, expect, it } from "vitest";
import { activeBlockedIds } from "./storeOrderBlocks";

const blocks = [{ product_id: "senapssill-kg", blocked_until: "2027-01-09" }];
describe("Tillfällig sillregel i butiksbeställning", () => {
  it("spärrar till och med 9 januari 2027 svensk tid", () => {
    expect(activeBlockedIds(blocks, new Date("2027-01-09T22:30:00Z")).has("senapssill-kg")).toBe(true);
  });
  it("släpper spärren automatiskt 10 januari 2027", () => {
    expect(activeBlockedIds(blocks, new Date("2027-01-09T23:30:00Z")).has("senapssill-kg")).toBe(false);
  });
});
