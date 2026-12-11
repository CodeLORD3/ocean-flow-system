import { receivingTempLate } from "@/lib/receivingTemp";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { supabase } from "@/integrations/supabase/client";

const sb = supabase as any;
const TZ = "Europe/Stockholm";

/** Svensk tid, t.ex. "2026-12-03 17:58". */
export const stockholmTime = (d: Date | string) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(d));
const day = (d: string) => stockholmTime(d).slice(0, 10);
const num = (v: number | null | undefined, dec = 1) => v == null ? "" : Number(v).toFixed(dec).replace(".", ",");
const txt = (v?: string | null) => (v ?? "").replace(/[\u2013\u2014\u2212]/g, "-").replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D\u201E]/g, '"').replace(/\u2026/g, "...").replace(/[\u00A0\u202F]/g, " ").replace(/[\u2022\u00B7]/g, "-");

/** Läser alla rader sida för sida (API:t ger högst 1000 per anrop). */
async function all<T>(build: () => any, table = ""): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build().range(from, from + 999);
    if (error) throw table ? new Error(`Kunde inte läsa tabellen ${table}: ${error.message}`) : error;
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

/** RPC som avbryter exporten med tydligt fel om den nekas, så att inget avsnitt blir tomt av behörighetsskäl. */
async function rpcOrFail(fn: string, args: Record<string, unknown>): Promise<any> {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(`Utdraget kunde inte skapas: ${fn} nekades (${error.message}).`);
  return data;
}

export interface HaccpExportInput { storeId: string; storeName: string; from: string; to: string; exportedBy: string }

/** Period [from, to] i svenska datum; gränser som UTC-tider med marginal, filtreras sedan på svenskt datum. */
function range(from: string, to: string) {
  const a = new Date(`${from}T00:00:00Z`); a.setUTCDate(a.getUTCDate() - 1);
  const b = new Date(`${to}T00:00:00Z`); b.setUTCDate(b.getUTCDate() + 2);
  const inside = (ts: string) => { const d = day(ts); return d >= from && d <= to; };
  return { lo: a.toISOString(), hi: b.toISOString(), inside };
}

export async function fetchHaccpExport({ storeId, from, to }: HaccpExportInput) {
  const { lo, hi, inside } = range(from, to);
  const { data: store, error: se } = await sb.from("stores").select("inventory_location_id").eq("id", storeId).maybeSingle();
  if (se) throw se;
  const loc = store?.inventory_location_id as string | null;

  const [points, reviews, deviations, cases, docs] = await Promise.all([
    all<any>(() => sb.from("control_points").select("id,name,category,unit,limit_min,limit_max").eq("store_id", storeId).order("id")),
    rpcOrFail("haccp_day_history", { _store_id: storeId, _from: from, _to: to }),
    all<any>(() => sb.from("deviations").select("id,created_at,title,description,immediate_action,root_cause,corrective_action,verification,responsible,responsible_staff_id,closed_at,actions_filled_by_name,actions_filled_at").eq("store_id", storeId).gte("created_at", lo).lt("created_at", hi).order("created_at")),
    all<any>(() => sb.from("authority_cases").select("id,myndighet,diarienummer,krav,status,deadline").eq("store_id", storeId).order("id")),
    sb.storage.from("haccp-dokument").list(storeId, { sortBy: { column: "name", order: "asc" } }).then((r: any) => { if (r.error) throw r.error; return (r.data ?? []).filter((f: any) => f.id); }),
  ]);

  const weekLo = new Date(`${from}T00:00:00Z`); weekLo.setUTCDate(weekLo.getUTCDate() - 6);
  const [cleaning, weeks, iceTests, instruments] = await Promise.all([
    all<any>(() => sb.from("store_cleaning_signatures").select("id,dag,staff_name,signed_at,undone_at,undone_by_name").eq("store_id", storeId).gte("dag", from).lte("dag", to).order("dag").order("signed_at").order("id"), "store_cleaning_signatures"),
    all<any>(() => sb.from("haccp_week_reviews").select("id,week_start,comment,signed_by_name,signed_at").eq("store_id", storeId).gte("week_start", weekLo.toISOString().slice(0, 10)).lte("week_start", to).order("week_start").order("id"), "haccp_week_reviews"),
    all<any>(() => sb.from("instrument_ice_tests").select("id,instrument_id,tested_on,reading_c,approved,action,measured_by_name,created_at").eq("store_id", storeId).gte("tested_on", from).lte("tested_on", to).order("tested_on").order("created_at").order("id"), "instrument_ice_tests"),
    all<any>(() => sb.from("instruments").select("id,name,instrument_type,serial_number,placement,active").eq("store_id", storeId).order("name").order("id"), "instruments"),
  ]);
  const history = (Array.isArray(reviews) ? reviews : []) as any[];
  const dayJournals: { day: string; sections: any[] }[] = [];
  for (const h of history.filter(h => h.status !== "ej_paborjad")) {
    const j = await rpcOrFail("haccp_day_get", { _store_id: storeId, _day: h.day });
    dayJournals.push({ day: h.day, sections: Array.isArray(j?.sections) ? j.sections : [] });
  }
  const { data: auth } = await sb.auth.getUser();
  const uid = auth?.user?.id;
  const [ra, rp] = uid ? await Promise.all([sb.rpc("has_role", { _user_id: uid, _role: "admin" }), sb.rpc("is_platform_admin", { _user_id: uid })]) : [{ data: false }, { data: false }];
  const canReadCases = !!(ra?.data || rp?.data);
  const pointIds = points.map(p => p.id);
  const cookJournal = await all<any>(() => sb.from("haccp_cook_journal").select("id,cooked_on,sheet_ref,batch,weight_kg,cook_done_at,core_temp_c,chill_start_at,chill_end_at,chill_end_temp_c,chill_minutes,status,measured_by_name,basis,is_late,entered_at,entered_by_name,products(name),lots(lot_number)").eq("store_id", storeId).gte("cooked_on", from).lte("cooked_on", to).order("cook_done_at").order("id"));
  const records = pointIds.length ? await all<any>(() => sb.from("control_records").select("id,control_point_id,value_numeric,value_bool,value_text,status,measured_at,comment,measured_by,measured_by_name,instrument_id,entered_at,entered_by_name,entry_basis").in("control_point_id", pointIds).gte("measured_at", lo).lt("measured_at", hi).order("measured_at").order("id")) : [];

  const moves = loc ? await all<any>(() => sb.from("stock_movements").select("id,created_at,movement_type,quantity_kg,quantity_pieces,lot_id,product_id").eq("location_id", loc).gte("created_at", lo).lt("created_at", hi).in("movement_type", ["overforing_in", "inleverans", "kundorder", "forsaljning", "overforing_ut"]).order("created_at").order("id")) : [];
  const inPeriod = moves.filter(m => inside(m.created_at));
  const lotIds = [...new Set(inPeriod.map(m => m.lot_id).filter(Boolean))] as string[];
  const productIds = [...new Set(inPeriod.map(m => m.product_id).filter(Boolean))] as string[];
  const chunk = <T,>(a: T[]) => Array.from({ length: Math.ceil(a.length / 200) }, (_, i) => a.slice(i * 200, i * 200 + 200));
  const lots: any[] = []; const products: any[] = []; const cooking: any[] = []; const chilling: any[] = [];
  for (const ids of chunk(lotIds)) {
    lots.push(...await all<any>(() => sb.from("lots").select("id,lot_number,commercial_name,receiving_temp_c,receiving_temp_measured_at,receiving_temp_source,receiving_temp_recorded_at,is_test").in("id", ids).order("id")));
    cooking.push(...await all<any>(() => sb.from("cooking_records").select("id,lot_id,cook_start,cook_end,core_temp_c,status").in("lot_id", ids).order("id")));
    chilling.push(...await all<any>(() => sb.from("chilling_records").select("id,lot_id,start_at,end_at,duration_minutes,end_temp_c,status").in("lot_id", ids).order("id")));
  }
  for (const ids of chunk(productIds)) products.push(...await all<any>(() => sb.from("products").select("id,name").in("id", ids).order("id")));
  const lotBy = new Map(lots.map(l => [l.id, l])); const prodBy = new Map(products.map(p => [p.id, p.name]));
  const pointBy = new Map(points.map(p => [p.id, p]));
  const instBy = new Map(instruments.map(i => [i.id, i]));
  // measured_by innehåller staff.id (registreringen sätter staff.id); äldre rader kan ha auth-användarens id.
  const personIds = [...new Set([...records.map(r => r.measured_by), ...deviations.map(v => v.responsible_staff_id)].filter(Boolean))] as string[];
  const staffRows: any[] = [];
  for (const ids of chunk(personIds)) {
    staffRows.push(...await all<any>(() => sb.from("staff").select("id,user_id,first_name,last_name").in("id", ids).order("id"), "staff"));
    staffRows.push(...await all<any>(() => sb.from("staff").select("id,user_id,first_name,last_name").in("user_id", ids).order("id"), "staff"));
  }
  const names = staffNameMap(staffRows);

  const line = (m: any) => { const l = lotBy.get(m.lot_id); return { tid: stockholmTime(m.created_at), vara: prodBy.get(m.product_id) ?? l?.commercial_name ?? "", parti: l?.lot_number ?? "Parti saknas", kg: m.quantity_kg, st: m.quantity_pieces, temp: l?.receiving_temp_c, lot: l }; };
  return {
    temperatures: records.filter(r => inside(r.measured_at)).map(r => ({ ...r, point: pointBy.get(r.control_point_id), measuredByLabel: r.measured_by_name || names.get(r.measured_by) || "", instrumentName: instBy.get(r.instrument_id)?.name ?? "" })),
    cleaning, weeks,
    iceTests: iceTests.map(t => ({ ...t, instrumentName: instBy.get(t.instrument_id)?.name ?? "" })),
    instruments: instruments.filter(i => i.active),
    receiving: inPeriod.filter(m => m.movement_type === "overforing_in" || m.movement_type === "inleverans").map(line),
    outgoing: inPeriod.filter(m => ["kundorder", "forsaljning", "overforing_ut"].includes(m.movement_type)).map(m => ({ ...line(m), typ: m.movement_type })),
    cooking: cooking.filter(c => c.cook_start && inside(c.cook_start)).map(c => ({ ...c, lot: lotBy.get(c.lot_id) })),
    chilling: chilling.filter(c => c.start_at && inside(c.start_at)).map(c => ({ ...c, lot: lotBy.get(c.lot_id) })),
    cookJournal,
    reviews: history, dayJournals, canReadCases, deviations: deviations.filter(d => inside(d.created_at)).map(v => ({ ...v, responsibleLabel: v.responsible || names.get(v.responsible_staff_id) || "" })), cases, docs: docs as any[],
  };
}

/** "Testregistrering" och "Efterregistrerad" (mottagningstemperatur) visas i utdraget i stället för att döljas. */
export function haccpLotMarks(lot: any, withTemp: boolean): string {
  if (!lot) return "";
  const marks: string[] = [];
  if (lot.is_test) marks.push("Testregistrering");
  if (withTemp && lot.receiving_temp_c != null && receivingTempLate(lot.receiving_temp_measured_at, lot.receiving_temp_recorded_at)) {
    marks.push(`Efterregistrerad (mättid ${lot.receiving_temp_measured_at ? stockholmTime(lot.receiving_temp_measured_at) : "okänd"}, källa ${lot.receiving_temp_source || "okänd"}${lot.receiving_temp_recorded_at ? `, registrerad ${stockholmTime(lot.receiving_temp_recorded_at)}` : ""})`);
  }
  return marks.join(". ");
}

/** "Efterregistrerad" för temperaturer som förts in i efterhand (entered_at satt). */
export function haccpRecordMark(r: any): string {
  if (!r?.entered_at) return "";
  return `Efterregistrerad (mätt av ${r.measured_by_name || "okänd"}, införd ${stockholmTime(r.entered_at)} av ${r.entered_by_name || "okänd"}, underlag ${r.entry_basis || "saknas"})`;
}

/** Kokjournalens markering: efterregistrerad när den förts in efter kokdagen. */
export function haccpCookJournalMark(c: any): string {
  const base = `Mätt av ${c.measured_by_name || "okänd"}, införd ${stockholmTime(c.entered_at)} av ${c.entered_by_name || "okänd"}`;
  return c.is_late ? `Efterregistrerad (${base}, underlag ${c.basis || "saknas"})` : base;
}

/** Namn per staff.id och per auth-användarens id. */
export function staffNameMap(rows: { id: string; user_id?: string | null; first_name?: string | null; last_name?: string | null }[]) {
  const m = new Map<string, string>();
  for (const s of rows) {
    const n = [s.first_name, s.last_name].filter(Boolean).join(" ").trim();
    if (!n) continue;
    m.set(s.id, n);
    if (s.user_id && !m.has(s.user_id)) m.set(s.user_id, n);
  }
  return m;
}

/** Gränskolumnen: tom utan gränser, "högst X", "lägst X" eller "X till Y". */
export function haccpLimitText(p: { limit_min?: number | null; limit_max?: number | null } | null | undefined): string {
  const lo = p?.limit_min, hi = p?.limit_max;
  if (lo != null && hi != null) return `${num(lo)} till ${num(hi)}`;
  if (hi != null) return `högst ${num(hi)}`;
  if (lo != null) return `lägst ${num(lo)}`;
  return "";
}

/** Värdet som det är sparat: tal med tecken, Ja/Nej eller text. */
export function haccpValueText(r: any): string {
  if (r.value_numeric != null) return `${num(r.value_numeric)} ${r.point?.unit ?? ""}`.trim();
  if (r.value_bool === true) return "Ja";
  if (r.value_bool === false) return "Nej";
  return r.value_text ?? "";
}

/** Delar kontrollregistreringarna i mätvärden och ja/nej- eller textkontroller. */
export function haccpControlRows(records: any[]) {
  const row = (r: any) => [stockholmTime(r.measured_at), r.point?.name ?? "", haccpValueText(r), haccpLimitText(r.point), r.status ?? "", r.measuredByLabel ?? r.measured_by_name ?? "", r.instrumentName ?? "", r.comment ?? "", haccpRecordMark(r)];
  return {
    temperature: records.filter(r => r.value_numeric != null).map(row),
    other: records.filter(r => r.value_numeric == null).map(row),
  };
}

export const HACCP_SECTION_TITLES: Record<string, string> = {
  mottagning: "Mottagning (OPRP 1)", temperatur: "Temperatur (OPRP 2)", rengoring: "Rengöring (OPRP 3)", ovriga_kontroller: "Övriga kontroller",
  kokning: "Kokning (CCP 1) och lag (OPRP 7)", nedkylning: "Nedkylning (CCP 2)", utlastning: "Utlastning", markning: "Märkning (OPRP 4)",
  hallbarhet: "Hållbarhet (OPRP 5)", avvikelser: "Avvikelser",
};

const DAY_STATUS: Record<string, string> = { signerad: "Signerad", oppen: "Öppen", ej_paborjad: "Ej påbörjad" };
const AUTO_STATUS: Record<string, string> = { ok: "Ok", saknas: "Saknas", avvikelse: "Avvikelse", inget_idag: "Inget i dag" };

/** Dagsjournal och signering från haccp_day_history: alla dagar i perioden, stigande. */
export function haccpDayHistoryRows(history: any[]): string[][] {
  return [...history].sort((x, y) => String(x.day).localeCompare(String(y.day))).map(h => [h.day, DAY_STATUS[h.status] ?? h.status ?? "", h.signed_by_name ?? "", h.signed_at ? stockholmTime(h.signed_at) : "", String(h.deviation_count ?? 0)]);
}

/** En rad per dag och avsnitt från haccp_day_get. */
export function haccpSectionReviewRows(days: { day: string; sections: any[] }[]): string[][] {
  return [...days].sort((x, y) => x.day.localeCompare(y.day)).flatMap(d => d.sections.map(v => [d.day, v.rubrik ?? HACCP_SECTION_TITLES[v.nyckel] ?? v.nyckel ?? "", AUTO_STATUS[v.auto_status] ?? v.auto_status ?? "", v.reviewed ? "Ja" : "Nej", v.reviewed_by_name ?? "", v.reviewed_at ? stockholmTime(v.reviewed_at) : "", v.comment ?? ""]));
}

export function haccpCleaningRows(rows: any[]): string[][] {
  return rows.map(c => [c.dag, c.staff_name ?? "", c.signed_at ? stockholmTime(c.signed_at) : "", c.undone_at ? `Ångrad ${stockholmTime(c.undone_at)} av ${c.undone_by_name || "okänd"}` : "Signerad"]);
}

export function haccpWeekRows(rows: any[]): string[][] {
  return rows.map(w => { const e = new Date(`${w.week_start}T00:00:00Z`); e.setUTCDate(e.getUTCDate() + 6); return [`${w.week_start} till ${e.toISOString().slice(0, 10)}`, w.comment ?? "", w.signed_by_name ?? "", w.signed_at ? stockholmTime(w.signed_at) : ""]; });
}

export function haccpIceTestRows(rows: any[]): string[][] {
  return rows.map(t => [t.tested_on, t.instrumentName ?? "", num(t.reading_c), t.approved ? "Ja" : "Nej", t.action ?? "", t.measured_by_name ?? "", t.created_at ? stockholmTime(t.created_at) : ""]);
}

/** Ett block per avvikelse: rubrikrad följd av fält och fulltext, så att inget kortas av. */
export function haccpDeviationBlocks(rows: any[]) {
  return rows.map(v => ({
    head: `${stockholmTime(v.created_at)}  ${v.title ?? ""}  (${v.closed_at ? `Stängd ${stockholmTime(v.closed_at)}` : "Öppen"})`,
    fields: [
      ["Beskrivning", v.description ?? ""], ["Omedelbar åtgärd", v.immediate_action ?? ""], ["Grundorsak", v.root_cause ?? ""],
      ["Korrigerande åtgärd", v.corrective_action ?? ""], ["Verifiering", v.verification ?? ""], ["Ansvarig", v.responsibleLabel ?? v.responsible ?? ""],
      ["Ifyllt av", v.actions_filled_at ? `${v.actions_filled_by_name ?? "okänd"} ${stockholmTime(v.actions_filled_at)}` : ""],
    ] as [string, string][],
  }));
}

const TYP: Record<string, string> = { kundorder: "Kundorder", forsaljning: "Försäljning", overforing_ut: "Överföring ut" };

/** Hämtar aktuella data och bygger PDF-utdraget; exporttiden sätts när knappen trycks. */
export async function buildHaccpExportPdf(input: HaccpExportInput) {
  const d = await fetchHaccpExport(input);
  const exportedAt = stockholmTime(new Date());
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const marin: [number, number, number] = [31, 77, 107];
  let y = 26;
  const head = () => {
    doc.setFillColor(...marin); doc.rect(0, 0, W, 14, "F");
    doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.text("Makrilltrade", 10, 9);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.text(txt(`HACCP > ${input.storeName} > Utdrag ${input.from} - ${input.to}`), 40, 9);
    doc.text(txt(`Exporterad ${exportedAt} av ${input.exportedBy}`), W - 10, 9, { align: "right" });
    doc.setTextColor(20);
  };
  head();
  doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.text(txt(`HACCP-utdrag - ${input.storeName}`), 10, 24);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9);
  doc.text(txt(`Period ${input.from} - ${input.to}. Hämtat direkt ur Makrilltrade vid exporttillfället. Tomma avsnitt betyder att inget är registrerat i systemet för perioden.`), 10, 30);
  y = 36;
  const section = (title: string, columns: string[], rows: (string | number)[][], emptyText = "Inget registrerat i Makrilltrade för perioden.") => {
    autoTable(doc, {
      startY: y, head: [[{ content: txt(`${title} (${rows.length})`), colSpan: columns.length, styles: { fillColor: marin, textColor: 255, fontStyle: "bold" } }], columns.map(txt)],
      body: rows.length ? rows.map(r => r.map(c => txt(String(c ?? "")))) : [[{ content: emptyText, colSpan: columns.length, styles: { textColor: 110, fontStyle: "italic" } }]],
      styles: { fontSize: 8, cellPadding: 1.4, overflow: "linebreak" }, headStyles: { fillColor: [230, 236, 240], textColor: 20 },
      margin: { top: 18, left: 10, right: 10, bottom: 14 }, didDrawPage: () => head(),
    });
    y = (doc as any).lastAutoTable.finalY + 6;
  };
  section("Dagsjournal och signering", ["Datum", "Status", "Signerad av", "Signerad", "Avsnitt med anmärkning"], haccpDayHistoryRows(d.reviews));
  section("Dagsjournal: granskning per avsnitt", ["Datum", "Avsnitt", "Systemets status", "Granskad", "Granskad av", "Tid", "Kommentar"], haccpSectionReviewRows(d.dayJournals));
  section("Veckogenomgång", ["Vecka", "Kommentar", "Signerad av", "Signerad"], haccpWeekRows(d.weeks));
  const ctrl = haccpControlRows(d.temperatures);
  const cc = ["Tid", "Kontrollpunkt", "Värde", "Gräns", "Status", "Mätt av", "Termometer", "Kommentar", "Markering"];
  section("Temperaturkontroller", cc, ctrl.temperature);
  section("Rengöring och övriga kontroller", cc, ctrl.other);
  section("Städsignering", ["Datum", "Signerad av", "Signerad", "Status"], haccpCleaningRows(d.cleaning));
  section("Isvattentest av termometrar", ["Datum", "Termometer", "Avläst i °C", "Godkänd", "Åtgärd eller anteckning", "Utförd av", "Registrerad"], haccpIceTestRows(d.iceTests));
  section("Termometrar", ["Namn", "Typ", "Serienummer", "Placering"], d.instruments.map(i => [i.name ?? "", i.instrument_type ?? "", i.serial_number ?? "", i.placement ?? ""]));
  section("Kokjournal per sats", ["Koket klart", "Produkt", "Blad-ID", "Sats", "Kg", "Kärntemp (C)", "Nedkylning", "Sluttemp", "Status", "Markering"], d.cookJournal.map(c => [stockholmTime(c.cook_done_at), c.products?.name ?? "", c.sheet_ref, c.batch ?? "", num(c.weight_kg), num(c.core_temp_c), c.chill_end_at ? `${stockholmTime(c.chill_start_at)} - ${stockholmTime(c.chill_end_at)} (${c.chill_minutes} min)` : "", num(c.chill_end_temp_c), c.status === "avvikelse" ? "Avvikelse" : "Godkänd", haccpCookJournalMark(c) + (c.lots?.lot_number ? `. Parti ${c.lots.lot_number}` : "")]));
  section("Kokning (CCP 1)", ["Start", "Slut", "Parti", "Kärntemp (C)", "Status", "Markering"], d.cooking.map(c => [stockholmTime(c.cook_start), c.cook_end ? stockholmTime(c.cook_end) : "", c.lot?.lot_number ?? "", num(c.core_temp_c), c.status ?? "", haccpLotMarks(c.lot, false)]));
  section("Nedkylning (CCP 2)", ["Start", "Slut", "Parti", "Minuter", "Sluttemp", "Status", "Markering"], d.chilling.map(c => [stockholmTime(c.start_at), c.end_at ? stockholmTime(c.end_at) : "", c.lot?.lot_number ?? "", c.duration_minutes ?? "", num(c.end_temp_c), c.status ?? "", haccpLotMarks(c.lot, false)]));
  section("Mottagning till butikens lager", ["Tid", "Vara", "Parti", "Kg", "St", "Mottagningstemp", "Markering"], d.receiving.map(r => [r.tid, r.vara, r.parti, num(r.kg), r.st ?? "", r.temp != null ? `${num(r.temp)} C` : "", haccpLotMarks(r.lot, true)]));
  section("Utleverans och försäljning", ["Tid", "Typ", "Vara", "Parti", "Kg", "St"], d.outgoing.map(r => [r.tid, TYP[r.typ] ?? r.typ, r.vara, r.parti, num(Math.abs(r.kg ?? 0)), r.st != null ? Math.abs(r.st) : ""]));
  {
    const blocks = haccpDeviationBlocks(d.deviations);
    const body: any[] = [];
    for (const b of blocks) {
      body.push([{ content: txt(b.head), colSpan: 2, styles: { fontStyle: "bold", fillColor: [245, 247, 248] } }]);
      for (const [k, v] of b.fields) body.push([txt(k), txt(v)]);
    }
    autoTable(doc, {
      startY: y, head: [[{ content: txt(`Avvikelser (${blocks.length})`), colSpan: 2, styles: { fillColor: marin, textColor: 255, fontStyle: "bold" } }]],
      body: body.length ? body : [[{ content: "Inget registrerat i Makrilltrade för perioden.", colSpan: 2, styles: { textColor: 110, fontStyle: "italic" } }]],
      styles: { fontSize: 8, cellPadding: 1.4, overflow: "linebreak" }, columnStyles: { 0: { cellWidth: 40, fontStyle: "bold" } },
      margin: { top: 18, left: 10, right: 10, bottom: 14 }, didDrawPage: () => head(),
    });
    y = (doc as any).lastAutoTable.finalY + 6;
  }
  section("Myndighetsärenden", ["Myndighet", "Diarienummer", "Krav", "Status", "Deadline"], d.canReadCases ? d.cases.map(c => [c.myndighet ?? "", c.diarienummer ?? "", c.krav ?? "", c.status ?? "", c.deadline ?? ""]) : [], d.canReadCases ? undefined : "Kan inte läsas med din behörighet");
  section("Journaler och bilagor på HACCP-sidan", ["Fil", "Senast ändrad"], d.docs.map(f => [f.name, f.updated_at ? stockholmTime(f.updated_at) : ""]));
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i); doc.setFontSize(7.5); doc.setTextColor(90);
    doc.text(txt(`Utdrag ur Makrilltrade - exporterad ${exportedAt}`), 10, doc.internal.pageSize.getHeight() - 6);
    doc.text(`Sida ${i} av ${n}`, W - 10, doc.internal.pageSize.getHeight() - 6, { align: "right" });
  }
  const file = `HACCP-utdrag_${input.storeName.replace(/[^A-Za-z0-9]+/g, "_")}_${input.from}_${input.to}.pdf`;
  return { doc, file, exportedAt };
}
