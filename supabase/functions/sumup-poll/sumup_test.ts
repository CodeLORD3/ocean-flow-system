import { processSumupEvent } from "../_shared/sumup-process.ts";
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  interpretLine,
  isOpenNow,
  majorToMinor,
  normalizePayment,
  parseNameWeight,
  scrubCard,
  interpretSaleItem,
  saleTransactionCode,
  profileDayBounds,
  isProfileReconcileTime,
  SumupClient,
} from "../_shared/sumup.ts";

Deno.test("belopp: decimaltal i huvudenhet blir minsta enhet", () => {
  assertEquals(majorToMinor(10.1), 1010);
  assertEquals(majorToMinor("246.76"), 24676);
  assertEquals(majorToMinor(null), 0);
});

Deno.test("viktvara: rapporterad kvantitet används rakt när decimaler finns", () => {
  const line = interpretLine(
    { name: "Lax filé", price: 39.5, quantity: 1.24, total_with_vat: 48.98, vat_rate: 0.026 },
    { isWeightItem: true },
  );
  assertEquals(line.quantitySource, "rapporterad");
  assertEquals(line.quantity, 1.24);
  assertEquals(line.externalQuantity, 1.24);
});

Deno.test("viktvara: heltalskvantitet härleds ur radtotal och kilopris", () => {
  const line = interpretLine(
    { name: "Lax filé", price: 39.5, quantity: 1, total_with_vat: 48.98 },
    { isWeightItem: true },
  );
  assertEquals(line.quantitySource, "harledd_pris");
  assertEquals(line.quantity, 1.24);
});

Deno.test("viktvara: kilopris ur prislistan när kassan skickar radtotal på quantity 1", () => {
  const line = interpretLine(
    { name: "Lax filé", quantity: 1, total_with_vat: 48.98 },
    { isWeightItem: true, kgPriceMinor: 3950 },
  );
  assertEquals(line.quantitySource, "harledd_pris");
  assertEquals(line.quantity, 1.24);
});

Deno.test("viktvara utan pris: okänd kvantitet, ingen gissning", () => {
  const line = interpretLine({ name: "Lax filé", quantity: 1 }, { isWeightItem: true });
  assertEquals(line.quantitySource, "okand");
  assertEquals(line.quantity, 1);
});

Deno.test("styckvara: heltal 2 behålls", () => {
  const line = interpretLine(
    { name: "Fiskbulle 400g", price: 6.5, quantity: 2, total_with_vat: 13 },
    { isWeightItem: false },
  );
  assertEquals(line.quantitySource, "rapporterad");
  assertEquals(line.quantity, 2);
  assertEquals(line.lineTotalMinor, 1300);
});

Deno.test("retur: negativ kvantitet ger positiv mängd, typen styr riktningen", () => {
  const line = interpretLine(
    { name: "Lax filé", price: 39.5, quantity: -1.24, total_with_vat: -48.98 },
    { isWeightItem: true },
  );
  assertEquals(line.quantity, 1.24);
  assertEquals(line.lineTotalMinor, -4898);
});

Deno.test("kortdata skrubbas i hela payloaden", () => {
  const scrubbed = scrubCard({
    id: "tx",
    card: { type: "VISA", last_4_digits: "4242" },
    events: [{ card: { masked_pan: "**** 4242" } }],
  });
  assertEquals(scrubbed.card.last_4_digits, undefined);
  assertEquals(scrubbed.events[0].card.masked_pan, undefined);
  assertEquals(scrubbed.card.type, "VISA");
});

Deno.test("betalsätt normaliseras", () => {
  assertEquals(normalizePayment("POS"), "card");
  assertEquals(normalizePayment("CASH"), "cash");
  assertEquals(normalizePayment("TWINT"), "twint");
  assertEquals(normalizePayment(undefined), "other");
});

Deno.test("tyst kassa-larm gäller bara inom öppettid", () => {
  const hours = [
    { weekday: 1, open_time: "09:00", close_time: "18:00", closed: false },
    { weekday: 0, open_time: null, close_time: null, closed: true },
  ];
  // Måndag 2026-08-17 10:00 Zürich = 08:00 UTC
  assertEquals(isOpenNow(hours, new Date("2026-08-17T08:00:00Z")), true);
  // Måndag 22:00 Zürich
  assertEquals(isOpenNow(hours, new Date("2026-08-17T20:00:00Z")), false);
  // Söndag stängt
  assertEquals(isOpenNow(hours, new Date("2026-08-16T10:00:00Z")), false);
});

/* --- Verkliga svar från Zollikons kassa (merchant MCNGCU6L, maj 2026) ---
   Kassan lägger vikten som prefix i namnet och skickar quantity = 1,
   där price är radens totalbelopp. Se docs/sumup-integration.md 4.1. */

Deno.test("viktprefix i namnet läses ut och namnet rensas", () => {
  assertEquals(parseNameWeight("0.724 kg Lachs filet"), {
    quantity: 0.724,
    cleanName: "Lachs filet",
    unit: "kg",
  });
  assertEquals(parseNameWeight("1.60 kg Seezunge (ganz)")?.quantity, 1.6);
  assertEquals(parseNameWeight("1,24 kg Leng")?.quantity, 1.24);
  assertEquals(parseNameWeight("150 g Kaviar")?.quantity, 0.15);
  assertEquals(parseNameWeight("Kaltgeräucherter Lachs 150g"), null);
  assertEquals(parseNameWeight("Skagen classic small"), null);
});

Deno.test("skarp rad: 0.724 kg Lachs filet ger vikt och kilopris", () => {
  const line = interpretLine(
    {
      name: "0.724 kg Lachs filet",
      price: 55.75,
      price_with_vat: 57.2,
      quantity: 1,
      total_with_vat: 57.2,
      vat_rate: 0.026,
    },
    { isWeightItem: true },
  );
  assertEquals(line.quantitySource, "namn_vikt");
  assertEquals(line.quantity, 0.724);
  assertEquals(line.cleanName, "Lachs filet");
  assertEquals(line.lineTotalMinor, 5720);
  assertEquals(line.unitPriceMinor, 7901); // 57.20 / 0.724 = 79.01 CHF/kg
  assertEquals(line.externalQuantity, 1);
});

Deno.test("skarp rad: viktvara känns igen även när enheten är styck i registret", () => {
  const line = interpretLine(
    { name: "0.32 kg Leng", price: 24.64, quantity: 1, total_with_vat: 25.28 },
    { isWeightItem: false },
  );
  assertEquals(line.quantitySource, "namn_vikt");
  assertEquals(line.quantity, 0.32);
});

Deno.test("skarp rad: styckvara i 2 st behåller heltalet och rensar inte namnet", () => {
  const line = interpretLine(
    { name: " Sourgood Brot", price: 11.69, quantity: 2, total_with_vat: 24.0 },
    { isWeightItem: false },
  );
  assertEquals(line.quantitySource, "rapporterad");
  assertEquals(line.quantity, 2);
  assertEquals(line.cleanName, "Sourgood Brot");
  assertEquals(line.lineTotalMinor, 2400);
});

Deno.test("retur av viktvara: vikten ur namnet, negativt belopp behålls", () => {
  const line = interpretLine(
    { name: "0.724 kg Lachs filet", price: -55.75, quantity: 1, total_with_vat: -57.2 },
    { isWeightItem: true },
  );
  assertEquals(line.quantity, 0.724);
  assertEquals(line.lineTotalMinor, -5720);
  assertEquals(line.unitPriceMinor, 7901);
});

Deno.test("Sales kg uses decimal quantity, not the name prefix", () => {
  const line = interpretSaleItem({ type: "CATALOG", name: "9 kg Lax", quantity: 0.724, unit_of_measure: { unit_id: "weight.kilogram" }, price: { unit_amount: 7900, total_gross_amount_final: 5720, taxes_final: [{ percentage: 2600 }] } });
  assertEquals(line.quantity, 0.724); assertEquals(line.quantitySource, "sales_api"); assertEquals(line.unitPriceMinor, 7900); assertEquals(line.lineTotalMinor, 5720); assertEquals(line.vatRate, 0.026);
});
Deno.test("Sales grams convert to kg", () => { assertEquals(interpretSaleItem({ quantity: 724, unit_of_measure: { unit_id: "weight.gram" } }).quantity, 0.724); });
Deno.test("Sales unknown weight flagged", () => { assertEquals(interpretSaleItem({ quantity: 1, unit_of_measure: { unit_id: "weight.pound" } }).unknownUnit, true); });
Deno.test("Sales pieces and missing unit stay pieces", () => { assertEquals(interpretSaleItem({ quantity: 2 }).unit, "st"); });
Deno.test("Sales payment cards scrub recursively", () => { assertEquals(scrubCard({ payments: [{ card: { last_4_digits: "1234", brand: "visa" } }] }), { payments: [{ card: { brand: "visa" } }] }); });
Deno.test("Sales code parses real charge URN without storing URN as receipt", () => { assertEquals(saleTransactionCode({ payments: [{ reference: "urn:sumup:charge:TAAA7UUKX37;1" }] }), "TAAA7UUKX37"); assertEquals(saleTransactionCode({ payments: [{ reference: "n/a" }] }), null); });
Deno.test("Zürich winter day", () => { assertEquals(profileDayBounds("2026-12-01", "Europe/Zurich"), { from: "2026-11-30T23:00:00.000Z", to: "2026-12-01T23:00:00.000Z" }); });
Deno.test("Zürich DST day is 23 hours", () => { const b = profileDayBounds("2026-03-29", "Europe/Zurich"); assertEquals(Date.parse(b.to) - Date.parse(b.from), 23 * 3600000); });
Deno.test("Zürich 03:30 uses winter/summer UTC correctly", () => { assertEquals(isProfileReconcileTime(new Date("2026-12-06T02:30:00Z")), true); assertEquals(isProfileReconcileTime(new Date("2026-07-06T01:30:00Z")), true); assertEquals(isProfileReconcileTime(new Date("2026-12-06T03:30:00Z")), false); });
Deno.test("Sales search headers and pagination", async () => {
  const original = globalThis.fetch; let calls = 0;
  globalThis.fetch = (async (_input: any, init: any) => {
    assertEquals(init.headers["User-Agent"], "makrilltrade-sumup-sync/2.0");
    const body = JSON.parse(init.body); assertEquals(body.pagination_limit, 25);
    assertEquals(body.payment_statuses, ["PAID", "CHARGED_BACK"]);
    if (calls++) { assertEquals(body.pagination_token, "next"); return Response.json({ items: [{ id: "second" }] }); }
    return Response.json({ items: [{ id: "first" }], pagination_token: "next" });
  }) as typeof fetch;
  try { assertEquals((await new SumupClient("test-only").searchSales("MC", "2026-12-01T00:00:00Z", "2026-12-02T00:00:00Z")).length, 2); } finally { globalThis.fetch = original; }
});
Deno.test("Sales 412 keeps exact body", async () => {
  const original = globalThis.fetch; globalThis.fetch = (async () => new Response("User-Agent required", { status: 412 })) as typeof fetch;
  try { let caught: any; try { await new SumupClient("test-only").sale("MC", "sale"); } catch(e) { caught=e; } assertEquals(caught.code,"user_agent");assertEquals(caught.message,"User-Agent required"); } finally { globalThis.fetch = original; }
});

Deno.test("Sales auth and upstream errors retain response body", async () => {
  const original = globalThis.fetch;
  try {
    for (const [status, code] of [[401,"auth"], [403,"auth"], [503,"upstream"]] as const) {
      globalThis.fetch = (async () => new Response(`real-status-${status}`, { status })) as typeof fetch;
      let caught: any; try { await new SumupClient("test-only").sale("MC", "sale"); } catch(e) { caught=e; }
      assertEquals(caught.code,code); assertEquals(caught.message,`real-status-${status}`);
    }
  } finally { globalThis.fetch = original; }
});
Deno.test("Sales cap at 40 pages refuses an incomplete success", async () => {
  const original = globalThis.fetch; let count=0;
  globalThis.fetch = (async () => { count++; return Response.json({ items: [{ id: String(count) }], pagination_token: "more" }); }) as typeof fetch;
  try { let caught: any; try { await new SumupClient("test-only").searchSales("MC", "start", "end"); } catch(e) { caught=e; } assertEquals(count,40);assertEquals(caught.code,"pagination_limit"); }
  finally { globalThis.fetch=original; }
});

Deno.test("SALE dispatch uses atomic RPC, never legacy PAYMENT writer", async () => {
  let called = false;
  const db = { rpc: async (name: string, args: any) => {
    assertEquals(name, "sumup_process_sale"); assertEquals(args._event_id, "sale-event"); called = true;
    return { data: { event_id: "sale-event", external_id: "sale", status: "bearbetad", movements: 1 }, error: null };
  }, from: () => { throw new Error("Legacy writer must not run for SALE"); } };
  const result = await processSumupEvent(db as any, { id: "sale-event", event_type: "SALE" } as any, {} as any);
  assertEquals(called, true); assertEquals(result.movements, 1);
});

Deno.test("Stockholm day and summer reconciliation are timezone-aware", () => {
  assertEquals(profileDayBounds("2026-12-02", "Europe/Stockholm"), { from: "2026-12-01T23:00:00.000Z", to: "2026-12-02T23:00:00.000Z" });
  assertEquals(isProfileReconcileTime(new Date("2026-07-06T01:30:00Z"), "Europe/Stockholm"), true);
  assertEquals(isProfileReconcileTime(new Date("2026-07-06T02:30:00Z"), "Europe/Stockholm"), false);
});
Deno.test("SEK final NET line uses gross and Swedish VAT", () => {
  const line = interpretSaleItem({ quantity: 0.724, unit_of_measure: { unit_id: "weight.kilogram" }, price: { unit_amount: 20000, total_gross_amount_final: 15000, taxes_final: [{ percentage: 6000 }] } });
  assertEquals(line.quantity, 0.724); assertEquals(line.vatRate, 0.06); assertEquals(line.lineTotalMinor, 15000);
});
Deno.test("Missing final VAT requires review", () => { assertEquals(interpretSaleItem({ quantity: 1 }).reviewStatus,"moms_saknas"); });
