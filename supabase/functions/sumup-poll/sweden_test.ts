import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

// Reads the exact financial helper used by the atomic SALE writer. No rows are written.
async function financial(sale: Record<string, unknown>, external = "swish") {
  const base = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!base || !key) throw new Error("Test runtime needs its Cloud binding");
  const res = await fetch(`${base}/rest/v1/rpc/sumup_sale_financials`, {
    method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ s: sale, external_means: external }),
  });
  if (!res.ok) { await res.body?.cancel(); throw new Error(`Financial helper HTTP ${res.status}`); }
  return await res.json();
}
const sale = (gross: number, payments: unknown[], taxes: unknown[] = []) => ({ price: { gross_amount: gross, taxes }, payments });
const payment = (method: string, amount: number, extra = {}) => ({ method, amount, status: "SUCCESSFUL", ...extra });

Deno.test("SEK: card 20150, Swish 10000, tips 150, sale remains 30000", async () => {
  const out = await financial(sale(30000, [payment("card",20150),payment("external",10000)]));
  assertEquals(out.payment_method,"card");
  assertEquals(out.payment_details.tips_minor,150);
  assertEquals(out.payment_details.payments.map((p: any)=>[p.method,p.amount_minor]), [["card",20150],["swish",10000]]);
});
Deno.test("SEK cash rounding below 100 minor units is recorded", async () => {
  const out = await financial(sale(10049,[payment("cash",10000)]));
  assertEquals(out.payment_details.rounding_minor,-49); assertEquals(out.last_error,null);
});
Deno.test("SEK cash discrepancy of 100 is not rounding", async () => {
  const out = await financial(sale(10100,[payment("cash",10000)]));
  assertEquals(out.payment_details.rounding_minor,0); assertEquals(out.last_error,"betalningsavvikelse: -100 minsta enheter");
});
Deno.test("SEK non-cash short payment is warned, not rounding", async () => {
  const out = await financial(sale(10049,[payment("card",10000)]));
  assertEquals(out.payment_details.rounding_minor,0); assertEquals(out.last_error,"betalningsavvikelse: -49 minsta enheter");
});
Deno.test("Swedish VAT 6/12/25 aggregates duplicate rates", async () => {
  const out=await financial(sale(5300,[payment("card",5300)],[
    {percentage:6000,net_amount:1000,tax_amount:60,gross_amount:1060},
    {percentage:6000,net_amount:1000,tax_amount:60,gross_amount:1060},
    {percentage:12000,net_amount:1500,tax_amount:180,gross_amount:1680},
    {percentage:25000,net_amount:1200,tax_amount:300,gross_amount:1500},
  ]));
  assertEquals(out.vat_breakdown,[{rate:0.06,net:2000,vat:120,gross:2120},{rate:0.12,net:1500,vat:180,gross:1680},{rate:0.25,net:1200,vat:300,gross:1500}]);
});
Deno.test("External payment uses profile setting and whatsapp_pay is other", async () => {
  assertEquals((await financial(sale(100,[payment("external",100)]),"external")).payment_method,"external");
  assertEquals((await financial(sale(100,[payment("whatsapp_pay",100)]))).payment_method,"other");
});
Deno.test("Failed payments retained but not counted; mobile wallets, gift card and TWINT normalized", async () => {
  for(const [method,extra,expected] of [["apple_pay",{},"card"],["google_pay",{},"card"],["gift_card",{},"gift_card"],["apm",{apm_type:"twint"},"twint"]] as const) {
    const out=await financial(sale(100,[payment(method,100,extra),payment("cash",99999,{status:"FAILED"})]));
    assertEquals(out.payment_method,expected); assertEquals(out.payment_details.payments.length,2); assertEquals(out.payment_details.tips_minor,0);
  }
});