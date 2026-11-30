import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Json, TablesInsert } from "@/integrations/supabase/types";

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

async function handleRequest(request: Record<string, unknown>) {
  switch (request.typ) {
    case "hamta": {
      const [settings, family_edits, article_edits, auth] = await Promise.all([
        readAll("settings"), readAll("family_edits"), readAll("article_edits"), supabase.auth.getUser(),
      ]);
      if (auth.error) throw auth.error;
      if (!auth.data.user) throw new Error("Du behöver vara inloggad");
      return { settings, family_edits, article_edits, user: { id: auth.data.user.id } };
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
    case "logga": {
      const { error } = await supabase.from("label_print_log").insert(labelPrintRow(request.rad));
      if (error) throw error;
      return null;
    }
    default: throw new Error("Okänd begäran");
  }
}

export default function Etiketter() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      try {
        const data = await handleRequest(request);
        if (iframeRef.current?.contentWindow === frame) {
          frame.postMessage({ kanal: "etiketter", svarPa: request.id, ok: true, data }, "*");
        }
      } catch (failure) {
        const detail = object(failure) && typeof failure.message === "string" ? failure.message : "Begäran kunde inte genomföras";
        if (iframeRef.current?.contentWindow === frame) {
          frame.postMessage({ kanal: "etiketter", svarPa: request.id, ok: false, fel: detail }, "*");
        }
      }
    };
    window.addEventListener("message", listener);
    return () => window.removeEventListener("message", listener);
  }, []);

  if (error) return <p role="alert" className="text-destructive">{error}</p>;
  if (html === null) return <p role="status" className="text-muted-foreground">Laddar etiketter …</p>;
  return <iframe ref={iframeRef} name="etiketter-inbyggd" sandbox="allow-scripts allow-modals"
    title="Etiketter" srcDoc={html} className="block h-[calc(100dvh-10rem)] w-full min-w-0 border-0 bg-card" />;
}