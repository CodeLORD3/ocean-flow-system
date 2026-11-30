import { describe, expect, it } from "vitest";

// Run against a temporary authenticated account without employee/manager rights.
// Secrets are supplied by the test runner, never stored in this file.
const url = process.env.COLLEAGUES_TEST_URL;
const key = process.env.COLLEAGUES_TEST_KEY;
const token = process.env.COLLEAGUES_TEST_TOKEN;
const integration = url && key && token ? describe : describe.skip;

integration("Kollegors serverbehörigheter", () => {
  async function read(manager: boolean, authenticated = true, next = false) {
    if (!url || !key || !token) throw new Error("Saknar testinloggning");
    return fetch(`${url}/rest/v1/rpc/shift_colleagues`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json", ...(authenticated ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ _from: "2026-11-30", _to: "2026-12-06", _manager: manager, _next: next }),
    });
  }
  it("ger inga andras pass när den inloggade inte har egna publicerade pass", async () => {
    const result = await read(false);
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual([]);
  });
  it("kan inte kringgå spärren genom att begära nästa pass", async () => {
    const result = await read(false, true, true);
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual([]);
  });
  it("ger inte chefsåtkomst för att klienten begär chefsläget", async () => {
    const result = await read(true);
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual([]);
  });
  it("avvisar anrop utan inloggning", async () => {
    expect((await read(false, false)).status).toBe(401);
  });
});