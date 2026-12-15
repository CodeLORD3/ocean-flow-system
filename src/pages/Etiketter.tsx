import { lotHoldMessage } from "@/lib/lotHold";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { labelOriginFromLot, lotIdsFromParam, lotQrImage } from "@/lib/foodLabelLot";
import { useSite } from "@/contexts/SiteContext";
import type { Json, TablesInsert } from "@/integrations/supabase/types";
import { labelDeclarations, markIngredientAllergens, readDeclarations } from "@/lib/productDeclarations";
import { labelLotScope, latestCreatedLabelLot, readOpenLabelLots, readWholesaleLabelLots, readWholesaleLabelLotsForRows } from "@/lib/labelWholesaleLots";
import { ensureTemporaryLot, isTemporaryLot, temporaryLotStore, TEMPORARY_LOT_COLUMNS } from "@/lib/temporaryLots";
import { displayOrderWeek } from "@/lib/orderWeek";

const targets = {
  settings: { table: "label_settings", key: "key", fields: ["key", "value"] },
  family_edits: { table: "label_family_edits", key: "family_id", fields: ["family_id", "data"] },
  article_edits: { table: "label_article_edits", key: "article_id", fields: ["article_id", "data"] },
  articles: { table: "label_articles", key: "id", fields: ["id", "family_id", "product_group", "name", "data"] },
} as const;

type Target = keyof typeof targets;

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function labelTarget(value: unknown, deleting = false): Target {
  if (typeof value !== "string" || !Object.hasOwn(targets, value) || (deleting && value === "articles")) {
    throw new Error("Otillåten tabell");
  }
  return value as Target;
}

export function labelRows(target: Target, value: unknown): Record<string, Json>[] {
  if (!Array.isArray(value) || value.length > 200 || !value.every(object)) {
    throw new Error("Begäran måste innehålla högst 200 rader");
  }
  const updated_at = new Date().toISOString();
  return value.map(row => {
    const clean: Record<string, Json> = { updated_at };
    for (const field of targets[target].fields) {
      if (Object.hasOwn(row, field)) clean[field] = row[field] as Json;
    }
    return clean;
  });
}

export function labelIds(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > 200 || !value.every(id => typeof id === "string")) {
    throw new Error("Begäran måste innehålla högst 200 strängar");
  }
  return value;
}

export function labelPrintRow(value: unknown) {
  if (!object(value) || typeof value.article_id !== "string" ||
    typeof value.copies !== "number" || !Number.isInteger(value.copies) || value.copies < 1 || value.copies > 200 ||
    !(value.weight_g === null || (typeof value.weight_g === "number" && Number.isFinite(value.weight_g))) ||
    !object(value.details)) {
    throw new Error("Ogiltiga utskriftsuppgifter");
  }
  return { article_id: value.article_id, copies: value.copies, weight_g: value.weight_g as number | null,
    details: value.details as Json };
}

export function isLabelMessage(event: Pick<MessageEvent, "source" | "data">, frame: Window | null | undefined) {
  return Boolean(frame && event.source === frame && object(event.data) &&
    event.data.kanal === "etiketter" && typeof event.data.id === "number");
}

/** Skrivaren på den här datorn. Sparas bara i webbläsaren, aldrig i label_settings. */
export const LABEL_DEVICE_KEY = "etiketter-enhet-format";
export type LabelDeviceFormat = "" | "brother-ql800-62x100";

export function labelDeviceFormat(value: unknown): LabelDeviceFormat {
  if (value === "" || value === "brother-ql800-62x100") return value;
  throw new Error("Otillåtet format");
}

export function readDeviceFormat(): LabelDeviceFormat {
  try { return labelDeviceFormat(window.localStorage.getItem(LABEL_DEVICE_KEY) ?? ""); } catch { return ""; }
}

function saveDeviceFormat(value: unknown) {
  const format = labelDeviceFormat(value);
  try {
    if (format) window.localStorage.setItem(LABEL_DEVICE_KEY, format);
    else window.localStorage.removeItem(LABEL_DEVICE_KEY);
  } catch { /* Lagringen kan vara avstängd. Valet gäller då tills sidan laddas om. */ }
}

/** Hela ordern som skickas till verktyget i svaret på "hamta". Inga priser. */
export interface LabelOrder {
  id: string; butik: string; vecka: string; leveransdatum: string | null;
  rader: { rad_id: string; sku: string | null; namn: string; enhet: string; bestallt: number; packat: number;
    vikt_per_st_kg: number | null; status: string | null }[];
}

const amount = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

/** Orderns rader i packsedelns ordning: kategori, sedan namn. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function labelOrder(order: any): LabelOrder {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const lines: any[] = Array.isArray(order?.shop_order_lines) ? order.shop_order_lines : [];
  const sorted = [...lines].sort((a, b) =>
    String(a.products?.category || "").localeCompare(String(b.products?.category || ""), "sv") ||
    String(a.products?.name || "").localeCompare(String(b.products?.name || ""), "sv"));
  return {
    id: order.id, butik: order.stores?.name || "", vecka: displayOrderWeek(order), leveransdatum: order.desired_delivery_date || null,
    rader: sorted.map(line => {
      const weight = Number(line.products?.weight_per_piece);
      return {
        rad_id: line.id, sku: line.products?.sku ?? null, namn: line.products?.name || "",
        enhet: line.unit || line.products?.unit || "kg",
        bestallt: amount(line.quantity_ordered), packat: amount(line.quantity_delivered),
        vikt_per_st_kg: line.products?.weight_per_piece != null && Number.isFinite(weight) ? weight : null,
        status: line.status ?? null,
      };
    }),
  };
}

export const labelOrderId = (value: string | null) => (value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value.toLowerCase() : null);

/** Läser ordern med användarens vanliga behörighet. */
async function loadLabelOrder(orderId: string): Promise<LabelOrder> {
  const { data, error } = await supabase.from("shop_orders")
    .select("id, order_week, desired_delivery_date, stores(name), shop_order_lines(id, unit, quantity_ordered, quantity_delivered, status, delivery_date, products(sku, name, unit, category, weight_per_piece))")
    .eq("id", orderId).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Ordern finns inte eller så saknar du behörighet till den.");
  return labelOrder(data);
}

async function readAll(target: "settings" | "family_edits" | "article_edits") {
  const config = targets[target];
  const rows = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.from(config.table)
      .select(target === "settings" ? "key,value" : `${config.key},data`)
      .order(config.key).range(offset, offset + 999);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) return rows;
  }
}

/** Förifyllt parti som skickas till verktyget i svaret på "hamta". Bara etikettens uppgifter, inga priser. */
export interface LabelLot {
  id: string; nr: string; sku: string | null; produkt: string | null; kg: number; tillverkad: string | null;
  omrade: string | null; redskapText: string | null; redskap: string; qr: { bild: string; mm: number };
  /** Låsta ursprungsuppgifter från partiet och stoppskäl (null = inget hindrar). */
  metod: "Fångad" | "Odlad" | null; metodText: string | null; stopp: string | null; stoppUtanRedskap: string | null; test: boolean;
  /** Tillfälligt officiellt parti som ska kompletteras med område, redskap och metod. */
  tillfalligt: boolean;
}

type LotRow = { id: string; lot_number: string; catch_area: string | null; fishing_gear: string | null; fishing_gear_code: string | null;
  production_method: string | null; produced_on: string | null; quantity_kg: number | null; is_test?: boolean | null; field_sources?: unknown };

async function toLabelLot(lot: LotRow, product: { sku: string | null; name: string | null } | null): Promise<LabelLot> {
  const qr = await lotQrImage(lot.id);
  const origin = labelOriginFromLot(lot);
  return {
    id: lot.id, nr: lot.lot_number, sku: product?.sku ?? null, produkt: product?.name ?? null,
    kg: Number(lot.quantity_kg) || 0, tillverkad: lot.produced_on,
    omrade: origin.omrade || null, redskapText: [lot.fishing_gear, lot.fishing_gear_code].filter(Boolean).join(" ") || null,
    redskap: origin.redskap, metod: origin.metod, metodText: lot.production_method, stopp: origin.stopp, stoppUtanRedskap: labelOriginFromLot(lot, false).stopp, test: !!lot.is_test, tillfalligt: isTemporaryLot(lot.field_sources),
    qr: { bild: qr.dataUrl, mm: qr.mm },
  };
}

async function loadLabelLot(lotId: string, open = false): Promise<LabelLot> {
  const { data: lot, error } = await supabase.from("lots").select(TEMPORARY_LOT_COLUMNS).eq("id", lotId).maybeSingle();
  if (error) throw error;
  if (!lot) throw new Error("Partiet finns inte.");
  if (open && lot.status === "avslutad") throw new Error("Partiet är avslutat.");
  const { data: product, error: productError } = lot.product_id
    ? await supabase.from("products").select("sku, name").eq("id", lot.product_id).maybeSingle()
    : { data: null, error: null };
  if (productError) throw productError;
  return toLabelLot(lot as LotRow, product);
}

const text = (v: unknown, max = 80) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Grossisten väljer från alla tillåtna lager, butiksvyn behåller sin avgränsning. */
async function searchLabelLots(storeId: string | null, request: Record<string, unknown>) {
  const skus = Array.isArray(request.skus) ? request.skus.filter((sku): sku is string => typeof sku === "string").slice(0, 20) : [];
  const { data, error } = storeId
    ? await (async () => {
      const results = await Promise.all([text(request.q) || null, ...(!text(request.q) ? skus : [])].map(q =>
        supabase.rpc("label_lot_choices", { _store_id: storeId, _q: q, _latin: text(request.latin) || null, _art: text(request.art) || null })));
      const error = results.find(result => result.error)?.error;
      const rows = [...new Map(results.flatMap(result => result.data ?? []).map(row => [row.id, row])).values()];
      rows.sort((a, b) => Number(skus.includes(b.sku ?? "")) - Number(skus.includes(a.sku ?? "")));
      return { data: rows, error };
    })()
    : { data: await readWholesaleLabelLots({ q: text(request.q), latin: text(request.latin), art: text(request.art), skus }), error: null };
  if (error) throw error;
  return (data ?? []).map(labelLotOut);
}

interface LabelLotChoice { id: string; lot_number: string; product_name: string | null; sku: string | null; supplier_name: string | null;
  saldo_kg: number | null; senast_mottagen: string | null; best_before: string | null; samma_art: boolean | null; is_test: boolean | null; lager?: string[] }
/** Regel 2: senast skapade partiet, i samma form som ett parti i listan men utan saldo och lager. */
const latestLotOut = (lot: { id: string; lot_number: string; best_before: string | null; field_sources?: unknown;
  products?: { name: string | null; sku: string | null } | null; suppliers?: { name: string | null } | null } | null) => lot && ({
  id: lot.id, nr: lot.lot_number, produkt: lot.products?.name ?? null, sku: lot.products?.sku ?? null, leverantor: lot.suppliers?.name ?? null,
  saldo: null, mottagen: null, bastFore: lot.best_before, sammaArt: null, test: false, lager: [],
  senastSkapat: true, markering: "senast skapat, ej i lager", tillfalligt: isTemporaryLot(lot.field_sources) });
const labelLotOut = (r: LabelLotChoice) => ({ id: r.id, nr: r.lot_number, produkt: r.product_name, sku: r.sku, leverantor: r.supplier_name,
  saldo: r.saldo_kg, mottagen: r.senast_mottagen, bastFore: r.best_before, sammaArt: r.samma_art, test: r.is_test,
  lager: r.lager ?? [] });

/** Hela ordern: alla rader i ett anrop. Grossisten läser partier och lagerrörelser en gång. */
async function searchOrderLabelLots(storeId: string | null, request: Record<string, unknown>) {
  const rows = (Array.isArray(request.rader) ? request.rader : []).filter(object).slice(0, 200).map(row => ({
    rad: typeof row.rad === "number" ? row.rad : -1, latin: text(row.latin), art: text(row.art),
    skus: Array.isArray(row.skus) ? row.skus.filter((sku): sku is string => typeof sku === "string").slice(0, 20) : [] }));
  if (!rows.length) return [];
  const open = await readOpenLabelLots();
  const latest = (row: typeof rows[number]) => latestLotOut(latestCreatedLabelLot(open, row));
  if (storeId) {
    const out = [];
    for (const row of rows) out.push({ rad: row.rad, partier: await searchLabelLots(storeId, { q: "", latin: row.latin, art: row.art, skus: row.skus }), senast_skapat: latest(row) });
    return out;
  }
  const lists = await readWholesaleLabelLotsForRows(rows, open);
  return rows.map((row, index) => ({ rad: row.rad, partier: lists[index].map(labelLotOut), senast_skapat: latest(row) }));
}

/** Regel 3: ett tillfälligt officiellt parti per orderrad, i samma form som "parti". Inga lagerrörelser. */
async function createTemporaryLabelLot(request: Record<string, unknown>): Promise<LabelLot> {
  const { lot, product } = await ensureTemporaryLot(temporaryLotStore, request);
  return toLabelLot(lot, product ? { sku: product.sku, name: product.name } : null);
}

async function pickLabelLot(storeId: string | null, id: unknown): Promise<LabelLot> {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Ogiltigt parti");
  if (!storeId) {
    const row = (await readWholesaleLabelLots({}, id)).find(lot => lot.id === id);
    if (!row) throw new Error("Partiet är inte inlevererat i något tillgängligt lager.");
    return toLabelLot(row, { sku: row.sku, name: row.product_name });
  }
  const { data, error } = await supabase.rpc("label_lot_choices", { _store_id: storeId, _q: null, _latin: null, _art: null });
  if (error) throw error;
  let row = (data ?? []).find((r) => r.id === id);
  if (!row) {
    // Fler än 60 träffar: sök på partiets nummer.
    const { data: lot } = await supabase.from("lots").select("lot_number").eq("id", id).maybeSingle();
    if (lot?.lot_number) {
      const res = await supabase.rpc("label_lot_choices", { _store_id: storeId, _q: lot.lot_number, _latin: null, _art: null });
      row = (res.data ?? []).find((r) => r.id === id);
    }
  }
  if (!row) throw new Error("Partiet finns inte i butikens lager.");
  return toLabelLot({ ...row, quantity_kg: Number(row.quantity_kg) }, { sku: row.sku, name: row.product_name });
}

async function handleRequest(request: Record<string, unknown>, parti: LabelLot | null, storeId: string | null, order: LabelOrder | null) {
  switch (request.typ) {
    case "hamta": {
      const [settings, family_edits, article_edits, auth, declarations] = await Promise.all([
        readAll("settings"), readAll("family_edits"), readAll("article_edits"), supabase.auth.getUser(), readDeclarations(),
      ]);
      if (auth.error) throw auth.error;
      if (!auth.data.user) throw new Error("Du behöver vara inloggad");
      return { settings, family_edits, article_edits, user: { id: auth.data.user.id }, parti, order, enhet: { format: readDeviceFormat() },
        declarations: labelDeclarations(declarations).map(p => ({ id: p.id, sku: p.sku, name: p.name, category: p.category,
          label_family_sku: p.label_family_sku, label_root_sku: p.label_root_sku, label_alias_skus: p.label_alias_skus,
          ingredients_text: p.ingredients_text, marked_ingredients: markIngredientAllergens(p.ingredients_text || "", p.allergens || []),
          allergens: p.allergens, may_contain: p.may_contain, source: p.effective_source,
          sub_ingredients_missing: p.sub_ingredients_missing, declaration_not_required: p.declaration_not_required,
          checked_at: p.ingredients_checked_at, shelf_life_days: p.shelf_life_days })) };
    }
    case "upsert": {
      const target = labelTarget(request.tabell);
      const rows = labelRows(target, request.rader);
      if (!rows.length) return null;
      let result;
      switch (target) {
        case "settings": result = await supabase.from("label_settings").upsert(rows as TablesInsert<"label_settings">[], { onConflict: "key" }); break;
        case "family_edits": result = await supabase.from("label_family_edits").upsert(rows as TablesInsert<"label_family_edits">[], { onConflict: "family_id" }); break;
        case "article_edits": result = await supabase.from("label_article_edits").upsert(rows as TablesInsert<"label_article_edits">[], { onConflict: "article_id" }); break;
        case "articles": result = await supabase.from("label_articles").upsert(rows as TablesInsert<"label_articles">[], { onConflict: "id" }); break;
      }
      if (result.error) throw result.error;
      return null;
    }
    case "radera": {
      const target = labelTarget(request.tabell, true);
      const ids = labelIds(request.ids);
      if (!ids.length) return null;
      let result;
      switch (target) {
        case "settings": result = await supabase.from("label_settings").delete().in("key", ids); break;
        case "family_edits": result = await supabase.from("label_family_edits").delete().in("family_id", ids); break;
        case "article_edits": result = await supabase.from("label_article_edits").delete().in("article_id", ids); break;
        default: throw new Error("Otillåten tabell");
      }
      if (result.error) throw result.error;
      return null;
    }
    case "enhet_spara": saveDeviceFormat(request.format); return null;
    case "partier": return searchLabelLots(storeId, request);
    case "partier_order": return searchOrderLabelLots(storeId, request);
    case "parti": {
      // Regel 2 och 3: partiet finns men är inte i lager. Läses med vanlig behörighet, avslutade partier nekas.
      if (request.ej_i_lager === true) {
        if (typeof request.lot_id !== "string" || !/^[0-9a-f-]{36}$/i.test(request.lot_id)) throw new Error("Ogiltigt parti");
        return loadLabelLot(request.lot_id, true);
      }
      return pickLabelLot(storeId, request.lot_id);
    }
    case "skapa_tillfalligt_parti": return createTemporaryLabelLot(request);
    case "logga": {
      const { error } = await supabase.from("label_print_log").insert(labelPrintRow(request.rad));
      if (error) throw new Error(lotHoldMessage(error));
      return null;
    }
    default: throw new Error("Okänd begäran");
  }
}

export const LABEL_FRAME_CLASS = "block h-[calc(100vh-10rem)] supports-[height:100dvh]:h-[calc(100dvh-10rem)] min-h-[40rem] w-full min-w-0 border-0 bg-card";

export default function Etiketter() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { site, activeStoreId } = useSite();
  const storeRef = useRef<string | null>(null);
  storeRef.current = labelLotScope(site, activeStoreId);
  // Kokta partier i tur och ordning. Hålls i sidan så att kön finns kvar när man byter flik.
  const [queue, setQueue] = useState<string[]>([]);
  const [position, setPosition] = useState(0);
  useEffect(() => {
    if (location.pathname !== "/etiketter") return;
    const ids = lotIdsFromParam(new URLSearchParams(location.search).get("partier"));
    if (ids.length) { setQueue(ids); setPosition(0); }
  }, [location.pathname, location.search]);
  const lotId = queue[position] ?? null;
  const lotQuery = useQuery({ queryKey: ["etikett-parti", lotId], queryFn: () => { if (!lotId) throw new Error("Inget parti valt"); return loadLabelLot(lotId); }, enabled: !!lotId, staleTime: Infinity });
  const partiRef = useRef<LabelLot | null>(null);
  partiRef.current = lotId ? lotQuery.data ?? null : null;
  // Hela ordern: ?order=<id> från grossistens orderkort.
  const [orderId, setOrderId] = useState<string | null>(null);
  useEffect(() => {
    if (location.pathname !== "/etiketter") return;
    setOrderId(labelOrderId(new URLSearchParams(location.search).get("order")));
  }, [location.pathname, location.search]);
  const finish = () => { setQueue([]); setPosition(0); navigate("/etiketter", { replace: true }); };
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [frameVersion, setFrameVersion] = useState(0);
  useEffect(() => { if (location.pathname === "/etiketter") setFrameVersion(v => v + 1); }, [location.pathname, location.key]);
  useEffect(() => { setFrameVersion(v => v + 1); }, [site, activeStoreId]);
  // Ordern läses om varje gång ramen laddas om, så att packade antal är aktuella.
  const orderQuery = useQuery({ queryKey: ["etikett-order", orderId, frameVersion], queryFn: () => { if (!orderId) throw new Error("Ingen order vald"); return loadLabelOrder(orderId); },
    enabled: !!orderId, staleTime: Infinity, gcTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false });
  const orderRef = useRef<LabelOrder | null>(null);
  orderRef.current = orderId ? orderQuery.data ?? null : null;

  useEffect(() => {
    const controller = new AbortController();
    fetch("/etiketter/etiketter-makrill.html", { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error("Etikettverktyget kunde inte hämtas. Ladda om sidan och försök igen.");
        return response.text();
      })
      .then(setHtml)
      .catch(() => {
        if (!controller.signal.aborted) setError("Etikettverktyget kunde inte hämtas. Ladda om sidan och försök igen.");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const listener = async (event: MessageEvent) => {
      const frame = iframeRef.current?.contentWindow;
      if (!frame || !isLabelMessage(event, frame)) return;
      const request = event.data as Record<string, unknown>;
      const progress = () => {
        if (iframeRef.current?.contentWindow === frame) {
          frame.postMessage({ kanal: "etiketter", svarPa: request.id, pending: true }, "*");
        }
      };
      progress();
      const progressTimer = window.setInterval(progress, 5000);
      try {
        if (request.typ === "oppna_produkt") {
          const id = request.product_id;
          if (id !== null && (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id))) throw new Error("Ogiltig produkt");
          navigate(typeof id === "string" ? `/products?markera=${encodeURIComponent(id)}` : "/products?vy=innehall");
          frame.postMessage({ kanal: "etiketter", svarPa: request.id, ok: true, data: null }, "*");
          return;
        }
        if (request.typ === "oppna_parti") {
          const id = request.lot_id;
          if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Ogiltigt parti");
          navigate(`/lot/${id}`);
          frame.postMessage({ kanal: "etiketter", svarPa: request.id, ok: true, data: null }, "*");
          return;
        }
        const data = await handleRequest(request, partiRef.current, storeRef.current, orderRef.current);
        if (iframeRef.current?.contentWindow === frame) {
          frame.postMessage({ kanal: "etiketter", svarPa: request.id, ok: true, data }, "*");
        }
      } catch (failure) {
        const detail = object(failure) && typeof failure.message === "string" ? failure.message : "Begäran kunde inte genomföras";
        if (iframeRef.current?.contentWindow === frame) {
          frame.postMessage({ kanal: "etiketter", svarPa: request.id, ok: false, fel: detail }, "*");
        }
      } finally {
        window.clearInterval(progressTimer);
      }
    };
    window.addEventListener("message", listener);
    return () => window.removeEventListener("message", listener);
  }, [navigate]);

  if (error) return <p role="alert" className="text-destructive">{error}</p>;
  if (html === null) return <p role="status" className="text-muted-foreground">Laddar etiketter …</p>;
  const queueBar = lotId && (
    <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
      <span>
        Kokt parti {position + 1} av {queue.length}
        {lotQuery.data ? `: ${lotQuery.data.nr}` : ""}
      </span>
      {position + 1 < queue.length
        ? <Button size="sm" onClick={() => setPosition(position + 1)}>Nästa parti</Button>
        : <Button size="sm" onClick={finish}>Klar</Button>}
      {position + 1 < queue.length && <Button size="sm" variant="outline" onClick={finish}>Avsluta</Button>}
    </div>
  );
  if (lotId && lotQuery.isError) return <>{queueBar}<p role="alert" className="text-destructive">Partiet kunde inte hämtas: {(lotQuery.error as Error).message}</p></>;
  if (lotId && !lotQuery.data) return <>{queueBar}<p role="status" className="text-muted-foreground">Hämtar partiet …</p></>;
  const orderBar = orderId && (
    <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
      <span>{orderQuery.data ? `Etiketter för order ${orderQuery.data.vecka} · ${orderQuery.data.butik}` : "Etiketter för hela ordern"}</span>
      <Button size="sm" variant="outline" onClick={() => navigate("/etiketter", { replace: true })}>Stäng ordern</Button>
    </div>
  );
  if (orderId && orderQuery.isError) return <>{queueBar}{orderBar}<p role="alert" className="text-destructive">Ordern kunde inte hämtas: {(orderQuery.error as Error).message}</p></>;
  if (orderId && !orderQuery.data) return <>{queueBar}{orderBar}<p role="status" className="text-muted-foreground">Hämtar ordern …</p></>;
  return <>{queueBar}{orderBar}<iframe key={`${lotId ?? "manuell"}-${orderId ?? "ingen-order"}-${frameVersion}`} ref={iframeRef} name="etiketter-inbyggd" sandbox="allow-scripts allow-modals"
    title="Etiketter" srcDoc={html} className={LABEL_FRAME_CLASS} /></>;
}