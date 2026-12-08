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
import { labelLotScope, readWholesaleLabelLots } from "@/lib/labelWholesaleLots";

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
}

type LotRow = { id: string; lot_number: string; catch_area: string | null; fishing_gear: string | null; fishing_gear_code: string | null;
  production_method: string | null; produced_on: string | null; quantity_kg: number | null; is_test?: boolean | null };

async function toLabelLot(lot: LotRow, product: { sku: string | null; name: string | null } | null): Promise<LabelLot> {
  const qr = await lotQrImage(lot.id);
  const origin = labelOriginFromLot(lot);
  return {
    id: lot.id, nr: lot.lot_number, sku: product?.sku ?? null, produkt: product?.name ?? null,
    kg: Number(lot.quantity_kg) || 0, tillverkad: lot.produced_on,
    omrade: origin.omrade || null, redskapText: [lot.fishing_gear, lot.fishing_gear_code].filter(Boolean).join(" ") || null,
    redskap: origin.redskap, metod: origin.metod, metodText: lot.production_method, stopp: origin.stopp, stoppUtanRedskap: labelOriginFromLot(lot, false).stopp, test: !!lot.is_test,
    qr: { bild: qr.dataUrl, mm: qr.mm },
  };
}

async function loadLabelLot(lotId: string): Promise<LabelLot> {
  const { data: lot, error } = await supabase.from("lots")
    .select("id, lot_number, product_id, quantity_kg, produced_on, catch_area, fishing_gear, fishing_gear_code, production_method, is_test")
    .eq("id", lotId).maybeSingle();
  if (error) throw error;
  if (!lot) throw new Error("Partiet finns inte.");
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
  return (data ?? []).map((r) => ({ id: r.id, nr: r.lot_number, produkt: r.product_name, sku: r.sku, leverantor: r.supplier_name,
    saldo: r.saldo_kg, mottagen: r.senast_mottagen, bastFore: r.best_before, sammaArt: r.samma_art, test: r.is_test,
    lager: "lager" in r ? r.lager : [] }));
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

async function handleRequest(request: Record<string, unknown>, parti: LabelLot | null, storeId: string | null) {
  switch (request.typ) {
    case "hamta": {
      const [settings, family_edits, article_edits, auth, declarations] = await Promise.all([
        readAll("settings"), readAll("family_edits"), readAll("article_edits"), supabase.auth.getUser(), readDeclarations(),
      ]);
      if (auth.error) throw auth.error;
      if (!auth.data.user) throw new Error("Du behöver vara inloggad");
      return { settings, family_edits, article_edits, user: { id: auth.data.user.id }, parti,
        declarations: labelDeclarations(declarations).map(p => ({ id: p.id, sku: p.sku, name: p.name, category: p.category,
          label_family_sku: p.label_family_sku, label_alias_skus: p.label_alias_skus,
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
    case "partier": return searchLabelLots(storeId, request);
    case "parti": return pickLabelLot(storeId, request.lot_id);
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
  const finish = () => { setQueue([]); setPosition(0); navigate("/etiketter", { replace: true }); };
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [frameVersion, setFrameVersion] = useState(0);
  useEffect(() => { if (location.pathname === "/etiketter") setFrameVersion(v => v + 1); }, [location.pathname, location.key]);
  useEffect(() => { setFrameVersion(v => v + 1); }, [site, activeStoreId]);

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
        const data = await handleRequest(request, partiRef.current, storeRef.current);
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
  return <>{queueBar}<iframe key={`${lotId ?? "manuell"}-${frameVersion}`} ref={iframeRef} name="etiketter-inbyggd" sandbox="allow-scripts allow-modals"
    title="Etiketter" srcDoc={html} className={LABEL_FRAME_CLASS} /></>;
}