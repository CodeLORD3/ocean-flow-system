/**
 * Kundbeställningar som packsedel för grossisten och produktionen.
 * Ren logik utan databasanrop: bygger order med rader och utskriftens HTML.
 */
import { groupOrderRows } from "@/lib/orderLineGrouping";
import { ORDER_STATUS_LABELS, ORDER_TYPE_LABELS, SOURCE_LABELS } from "@/lib/customerOrders";
import { esc, fmtQty } from "@/lib/productionDone";

const TZ = "Europe/Stockholm";

export interface SlipOrderRow {
  id: string;
  order_number: string | null;
  store_id: string | null;
  customer_name_snapshot: string | null;
  customer_phone_snapshot: string | null;
  order_type: string | null;
  wanted_date: string;
  wanted_time: string | null;
  wanted_time_window: string | null;
  status: string | null;
  source: string | null;
  note: string | null;
  allergy_note: string | null;
  delivery_street: string | null;
  delivery_postal_code: string | null;
  delivery_city: string | null;
  shopify_order_number: string | null;
  created_at: string;
}
export interface SlipLineRow {
  id: string;
  customer_order_id: string;
  product_id: string | null;
  free_text_name: string | null;
  shopify_title: string | null;
  quantity_ordered: number | string | null;
  quantity_packed: number | string | null;
  unit: string | null;
  pack_status: string | null;
  note: string | null;
  sort_order: number | null;
}
export interface SlipProductRow {
  id: string;
  name: string | null;
  unit: string | null;
  category: string | null;
  parent_product_id: string | null;
}

export interface SlipLine {
  id: string;
  name: string;
  /** Tom när varan saknar kategori; grupperingen lägger den under Övrigt. */
  category: string | null;
  unit: string;
  ordered: number;
  /** null = inget packat ännu, fältet lämnas tomt på utskriften. */
  packed: number | null;
  note: string;
  unlinked: boolean;
}
export interface SlipOrder {
  id: string;
  orderNumber: string;
  webNumber: string;
  storeId: string | null;
  storeName: string;
  customerName: string;
  customerPhone: string;
  wantedDate: string;
  wantedTime: string;
  createdAt: string;
  status: string;
  orderType: string;
  source: string;
  note: string;
  allergyNote: string;
  address: string;
  lines: SlipLine[];
}

/** Statusfilter i vyn. null = alla statusar. */
export const SLIP_STATUS_FILTERS = {
  active: { label: "Aktiva (ny, bekräftad, packad)", statuses: ["ny", "bekraftad", "packad", "delvis_utlamnad"] },
  to_pack: { label: "Att packa (ny, bekräftad)", statuses: ["ny", "bekraftad"] },
  packad: { label: "Packad", statuses: ["packad"] },
  done: { label: "Avhämtad eller levererad", statuses: ["avhamtad", "levererad"] },
  avbruten: { label: "Avbruten", statuses: ["avbruten"] },
  all: { label: "Alla statusar", statuses: null },
} as const satisfies Record<string, { label: string; statuses: readonly string[] | null }>;
export type SlipStatusFilter = keyof typeof SLIP_STATUS_FILTERS;

const num = (v: unknown) => Number(v) || 0;
const text = (v: unknown) => String(v ?? "").trim();

/** Dagen n dagar efter en ÅÅÅÅ-MM-DD-dag, utan tidszonsglidning. */
export function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const slipStatusLabel = (s: string) => (ORDER_STATUS_LABELS as Record<string, string>)[s] ?? (s || "Okänd status");
export const slipTypeLabel = (s: string) => (ORDER_TYPE_LABELS as Record<string, string>)[s] ?? s;
export const slipSourceLabel = (s: string) => SOURCE_LABELS[s] ?? s;

const longDay = new Intl.DateTimeFormat("sv-SE", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const createdFmt = new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: TZ });
export const slipDay = (day: string) => (day ? longDay.format(new Date(`${day}T12:00:00Z`)) : "Datum saknas");
export const slipCreated = (iso: string) => (iso ? createdFmt.format(new Date(iso)) : "");

function lineOf(l: SlipLineRow, products: Map<string, SlipProductRow>): SlipLine {
  const p = l.product_id ? products.get(l.product_id) : undefined;
  const parent = p?.parent_product_id ? products.get(p.parent_product_id) : undefined;
  const ordered = num(l.quantity_ordered);
  const packedQty = l.quantity_packed == null ? null : num(l.quantity_packed);
  const packed = l.pack_status === "packad" ? (packedQty ?? ordered) : packedQty && packedQty > 0 ? packedQty : null;
  return {
    id: l.id,
    name: text(p?.name) || text(l.free_text_name) || text(l.shopify_title) || "Okänd vara",
    category: text(p?.category) || text(parent?.category) || null,
    unit: text(l.unit) || text(p?.unit) || "st",
    ordered,
    packed,
    note: text(l.note),
    unlinked: !p,
  };
}

/** Bygger order med rader. Strukna rader och rader utan mängd tas inte med. */
export function buildSlipOrders(
  orders: readonly SlipOrderRow[], lines: readonly SlipLineRow[],
  products: Map<string, SlipProductRow>, storeNames: Map<string, string>,
): SlipOrder[] {
  const byOrder = new Map<string, SlipLine[]>();
  for (const l of [...lines].sort((a, b) => num(a.sort_order) - num(b.sort_order))) {
    if (l.pack_status === "struken" || num(l.quantity_ordered) <= 0) continue;
    const list = byOrder.get(l.customer_order_id) ?? [];
    list.push(lineOf(l, products));
    byOrder.set(l.customer_order_id, list);
  }
  const out = orders.map((o): SlipOrder => ({
    id: o.id,
    orderNumber: text(o.order_number) || o.id.slice(0, 8).toUpperCase(),
    webNumber: text(o.shopify_order_number),
    storeId: o.store_id,
    storeName: (o.store_id && storeNames.get(o.store_id)) || "Okänd butik",
    customerName: text(o.customer_name_snapshot) || "Namn saknas",
    customerPhone: text(o.customer_phone_snapshot),
    wantedDate: o.wanted_date,
    wantedTime: o.wanted_time ? String(o.wanted_time).slice(0, 5) : text(o.wanted_time_window),
    createdAt: o.created_at,
    status: text(o.status),
    orderType: text(o.order_type),
    source: text(o.source),
    note: text(o.note),
    allergyNote: text(o.allergy_note),
    address: [text(o.delivery_street), [text(o.delivery_postal_code), text(o.delivery_city)].filter(Boolean).join(" ")].filter(Boolean).join(", "),
    lines: byOrder.get(o.id) ?? [],
  }));
  return out.sort((a, b) =>
    a.wantedDate.localeCompare(b.wantedDate)
    || (a.wantedTime || "99").localeCompare(b.wantedTime || "99")
    || a.storeName.localeCompare(b.storeName, "sv")
    || a.orderNumber.localeCompare(b.orderNumber, "sv"));
}

/** Rader per kategori i grossistpacksedelns fasta ordning. */
export const slipGroups = (order: SlipOrder) => groupOrderRows(order.lines);

/** Fritextsökning på kund, telefon, ordernummer och butik. */
export function filterSlipOrders(orders: readonly SlipOrder[], search: string) {
  const q = search.trim().toLocaleLowerCase("sv-SE");
  if (!q) return [...orders];
  return orders.filter((o) => [o.customerName, o.customerPhone, o.orderNumber, o.webNumber, o.storeName].some((v) => v.toLocaleLowerCase("sv-SE").includes(q)));
}

const SLIP_CSS = `<style>
.slip{font-family:'Segoe UI',Barlow,Arial,sans-serif;color:#111;font-size:13px;break-after:page;page-break-after:always}
.slip:last-child{break-after:auto;page-break-after:auto}
.slip .customer-card{border:2px solid #111;border-radius:6px;padding:10px;break-inside:avoid;page-break-inside:avoid;overflow-wrap:anywhere}
.slip .customer-number{font-size:12px;font-weight:700;margin-bottom:6px}
.slip .customer-header{border-bottom:2px solid #111;padding-bottom:8px;margin-bottom:8px}
.slip .allergy{border:2px solid #111;background:#fff1ed;font-weight:700}
.slip .head{text-align:center;border-bottom:3px solid #111;padding-bottom:6px;margin-bottom:10px}
.slip .title{font-size:20px;font-weight:800;letter-spacing:1px;text-transform:uppercase}
.slip .sub{font-size:12px;color:#555}
.slip .top{display:flex;gap:10px;margin-bottom:8px}
.slip .box{flex:1;border:2px solid #111;border-radius:4px;padding:6px 8px;min-width:0}
.slip .lbl{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:#444}
.slip .big{font-size:22px;font-weight:800;line-height:1.15;word-wrap:break-word}
.slip .mid{font-size:15px;font-weight:600}
.slip .meta{display:flex;flex-wrap:wrap;gap:4px 18px;margin-bottom:8px;font-size:13px}
.slip .note{border:3px solid #111;border-radius:4px;padding:6px 8px;margin-bottom:8px;font-size:15px;white-space:pre-wrap}
.slip table{width:100%;border-collapse:collapse;table-layout:auto}
.slip th,.slip td{border-bottom:1px solid #ccc;padding:5px 4px;text-align:left;vertical-align:top}
.slip thead th{background:#222;color:#fff;font-size:11px;text-transform:uppercase;letter-spacing:.5px}
.slip .cat th{background:#eee;border-top:2px solid #111;border-bottom:1px solid #111;font-size:13px;break-after:avoid}
.slip .chk{width:26px;text-align:center}
.slip .chk i{display:inline-block;width:13px;height:13px;border:1.5px solid #555;border-radius:2px}
.slip .q{width:90px;text-align:center;border:2px solid #333;font-family:'IBM Plex Mono',monospace;font-size:14px;white-space:nowrap}
.slip .ln{font-style:italic;font-weight:600;border-left:3px solid #111;padding-left:6px;margin-top:2px;white-space:pre-wrap}
.slip .sign{display:flex;gap:16px;margin-top:22px}
.slip .sign div{flex:1;border-top:1px solid #999;padding-top:3px;text-align:center;font-size:11px;font-weight:600;text-transform:uppercase;color:#555}
.slip .foot{margin-top:12px;border-top:1px solid #ccc;padding-top:4px;font-size:11px;color:#777;display:flex;justify-content:space-between}
@media print{@page{size:A4;margin:14mm 12mm}body{margin:0}}
</style>`;

function slipSection(o: SlipOrder, printedAt: string, embedded = false, index = 0, count = 1) {
  const groups = slipGroups(o);
  const rows = groups.map((g) => `<tr class="cat"><th colspan="4">${esc(g.category)} (${g.lines.length} ${g.lines.length === 1 ? "rad" : "rader"})</th></tr>${g.lines.map((l) => `<tr>
<td class="chk"><i></i></td>
<td>${esc(l.name)}${l.unlinked ? ' <span class="sub">(ej kopplad)</span>' : ""}${l.note ? `<div class="ln">Anteckning: ${esc(l.note)}</div>` : ""}</td>
<td class="q">${esc(fmtQty(l.ordered))} ${esc(l.unit)}</td>
<td class="q">${l.packed == null ? "&nbsp;" : `${esc(fmtQty(l.packed))} ${esc(l.unit)}`}</td></tr>`).join("")}`).join("");
  const meta = [
    ["Ordernummer", o.orderNumber],
    o.webNumber ? ["Webborder", o.webNumber] : null,
    ["Beställd", slipCreated(o.createdAt)],
    o.orderType ? ["Typ", slipTypeLabel(o.orderType)] : null,
    o.source ? ["Källa", slipSourceLabel(o.source)] : null,
    ["Status", slipStatusLabel(o.status)],
    ["Antal rader", String(o.lines.length)],
  ].filter(Boolean) as [string, string][];
  return `<section class="slip">
${embedded ? "" : '<div class="head"><div class="title">Packsedel kundbeställning</div><div class="sub">Customer Order Packing Slip</div></div>'}
<div class="customer-card"><div class="customer-number">Kund ${index + 1} av ${count}</div>
<div class="customer-header"><div class="lbl">KUND</div><div class="big">${esc(o.customerName)}</div><div class="mid">${o.customerPhone ? `Telefon: ${esc(o.customerPhone)}` : "Telefon saknas"}</div><div class="mid">Ordernummer: ${esc(o.orderNumber)}</div><div class="mid">${o.orderType === "leverans" ? "Leveransdatum" : "Hämtdatum"}: ${esc(slipDay(o.wantedDate))}${o.wantedTime ? ` kl. ${esc(o.wantedTime)}` : ""}</div>${o.address ? `<div>Adress: ${esc(o.address)}</div>` : ""}</div>
<div class="top">
<div class="box"><div class="lbl">Butik som beställt</div><div class="big">${esc(o.storeName)}</div></div>
<div class="box"><div class="lbl">${o.orderType === "upphamtning" || !o.orderType ? "Hämtdatum" : "Leveransdatum"}</div><div class="big">${esc(slipDay(o.wantedDate))}</div>${o.wantedTime ? `<div class="mid">kl. ${esc(o.wantedTime)}</div>` : ""}</div>
</div>
<div class="meta">${meta.map(([k, v]) => `<span><b>${esc(k)}:</b> ${esc(v)}</span>`).join("")}</div>
${o.note ? `<div class="note"><div class="lbl">Kundens anteckning</div>${esc(o.note)}</div>` : ""}
${o.allergyNote ? `<div class="note allergy"><div class="lbl">ALLERGI</div>${esc(o.allergyNote)}</div>` : ""}
<table><thead><tr><th class="chk">✓</th><th>Produkt</th><th style="text-align:center">Beställt</th><th style="text-align:center">Packat</th></tr></thead>
<tbody>${rows || '<tr><td colspan="4">Inga rader på beställningen.</td></tr>'}</tbody></table></div>
${embedded ? "" : `<div class="sign"><div>Packad av</div><div>Kontrollerad av</div><div>Utlämnad av</div></div>
<div class="foot"><span>Utskriven: ${esc(printedAt)}</span><span>${esc(o.storeName)}, ${esc(o.orderNumber)}</span></div>`}
</section>`;
}

/** Utskriftens innehåll: en sida per order. */
export function slipHtml(orders: readonly SlipOrder[], now = new Date()) {
  const printedAt = createdFmt.format(now);
  return SLIP_CSS + orders.map((o, i) => slipSection(o, printedAt, false, i, orders.length)).join("");
}

/** Samma kundorderblock, utan egen sidbrytning eller signatur, inuti grossistpacksedeln. */
export function customerAppendixTitle(storeName: string, day: string, count: number) {
  return `Kundbeställningar för ${storeName} ${slipDay(day)} (${count} st)`;
}
export function customerAppendixHtml(orders: readonly SlipOrder[], storeName: string, day: string) {
  if (!orders.length) return "";
  return SLIP_CSS.replace(/@media print\{.*?body\{margin:0\}\}/, "") + `<style>.customer-appendix .slip{break-after:auto;page-break-after:auto;margin-top:16px}.customer-appendix h2{font-size:18px;margin:16px 0 10px}.customer-appendix .top{flex-wrap:wrap}.customer-appendix td{overflow-wrap:anywhere}</style><div class="customer-appendix"><h2>${esc(customerAppendixTitle(storeName, day, orders.length))}</h2>${orders.map((o, i) => slipSection(o, "", true, i, orders.length)).join("")}</div>`;
}
