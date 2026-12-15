import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const html = readFileSync("public/etiketter/etiketter-makrill.html", "utf8");
const block = html.slice(html.indexOf("/* RENA-ORDERREGLER-START */"), html.indexOf("/* RENA-ORDERREGLER-SLUT */"));
const { orderPartiAuto, ORDER_FALL, orderForstaFall } = new Function(`${block}; return { orderPartiAuto, ORDER_FALL, orderForstaFall };`)() as {
  orderPartiAuto: (partier: Record<string, unknown>[] | null, skus: string[]) => string;
  ORDER_FALL: { klump: number; qr: boolean }[];
  orderForstaFall: (prova: (fall: { klump: number; qr: boolean }) => unknown) => { f: unknown; fall: { klump: number; qr: boolean } } | null;
};
const lot = (id: string, sku: string, mottagen: string | null, bastFore: string | null, nr: string, sammaArt = false) => ({ id, sku, mottagen, bastFore, nr, sammaArt });

describe("hela ordern: automatiskt partival", () => {
  const skus = ["FS-001", "FS-001-KG"];
  it("tar radens egna artikelnummer före samma art, även när arten kom in senare", () => {
    expect(orderPartiAuto([lot("art", "FS-999", "2026-12-15T08:00:00Z", null, "P9", true), lot("egen", "FS-001", "2026-12-10T08:00:00Z", null, "P1")], skus)).toBe("egen");
  });
  it("väljer senaste inleverans bland egna, även via alias", () => {
    expect(orderPartiAuto([lot("gammal", "FS-001", "2026-12-10T08:00:00Z", "2026-12-30", "P1"), lot("ny", "FS-001-KG", "2026-12-14T08:00:00Z", "2026-12-18", "P2")], skus)).toBe("ny");
  });
  it("vid lika inleverans vinner senaste bäst före, sedan högsta partinummer", () => {
    const t = "2026-12-14T08:00:00Z";
    expect(orderPartiAuto([lot("a", "FS-001", t, "2026-12-18", "P9"), lot("b", "FS-001", t, "2026-12-20", "P1")], skus)).toBe("b");
    expect(orderPartiAuto([lot("a", "FS-001", t, "2026-12-20", "P2"), lot("b", "FS-001", t, "2026-12-20", "P10")], skus)).toBe("b");
  });
  it("faller tillbaka på samma art med samma regel", () => {
    expect(orderPartiAuto([lot("a", "X-1", "2026-12-10T08:00:00Z", null, "P1", true), lot("b", "X-2", "2026-12-12T08:00:00Z", null, "P2", true), lot("c", "X-3", "2026-12-15T08:00:00Z", null, "P3")], skus)).toBe("b");
  });
  it("väljer inget parti när varken artikelnummer eller art passar", () => {
    expect(orderPartiAuto([lot("c", "X-3", "2026-12-15T08:00:00Z", null, "P3")], skus)).toBe("");
    expect(orderPartiAuto([], skus)).toBe("");
    expect(orderPartiAuto(null, skus)).toBe("");
  });
});

describe("hela ordern: fallordning när etiketten inte ryms", () => {
  it("prövar i beslutad ordning", () => {
    expect(ORDER_FALL).toEqual([{ klump: 0, qr: true }, { klump: 1, qr: true }, { klump: 2, qr: true }, { klump: 0, qr: false }, { klump: 2, qr: false }]);
  });
  it("tar första fallet som ryms och slutar pröva", () => {
    const provade: unknown[] = [];
    const svar = orderForstaFall(fall => { provade.push(fall); return !fall.qr ? { k: 0.9 } : null; });
    expect(svar).toEqual({ f: { k: 0.9 }, fall: { klump: 0, qr: false } });
    expect(provade).toHaveLength(4);
  });
  it("behåller allt när etiketten ryms direkt", () => {
    expect(orderForstaFall(() => ({ k: 1 }))?.fall).toEqual({ klump: 0, qr: true });
  });
  it("svarar null när inget fall ryms", () => {
    expect(orderForstaFall(() => null)).toBeNull();
  });
});
