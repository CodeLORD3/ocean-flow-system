import { describe, it, expect } from "vitest";
import { installLegacyPolyfills, PROMISE_WITH_RESOLVERS_SOURCE } from "@/lib/legacyPolyfills";

function oldBrowserGlobals() {
  const P = class extends Promise<unknown> {} as unknown as PromiseConstructor;
  const AS = class {} as unknown as typeof AbortSignal;
  const U = class extends URL {} as unknown as typeof URL;
  // Subclasses inherit today's native statics; hide them so the polyfill must install.
  Object.defineProperty(P, "withResolvers", { value: undefined, configurable: true, writable: true });
  Object.defineProperty(U, "canParse", { value: undefined, configurable: true, writable: true });
  return { Promise: P, AbortSignal: AS, AbortController, URL: U } as unknown as typeof globalThis;
}

describe("legacy polyfills (Chrome 103)", () => {
  it("adds Promise.withResolvers that resolves", async () => {
    const g = oldBrowserGlobals();
    installLegacyPolyfills(g);
    const { promise, resolve } = (g.Promise as unknown as { withResolvers: () => { promise: Promise<number>; resolve: (n: number) => void } }).withResolvers();
    resolve(7);
    await expect(promise).resolves.toBe(7);
  });

  it("adds AbortSignal.any that aborts when one input aborts", () => {
    const g = oldBrowserGlobals();
    installLegacyPolyfills(g);
    const a = new AbortController();
    const b = new AbortController();
    const any = (g.AbortSignal as unknown as { any: (s: AbortSignal[]) => AbortSignal }).any([a.signal, b.signal]);
    expect(any.aborted).toBe(false);
    b.abort("stop");
    expect(any.aborted).toBe(true);
    expect(any.reason).toBe("stop");
  });

  it("AbortSignal.any is aborted at once when an input already is", () => {
    const g = oldBrowserGlobals();
    installLegacyPolyfills(g);
    const a = new AbortController();
    a.abort("x");
    expect((g.AbortSignal as unknown as { any: (s: AbortSignal[]) => AbortSignal }).any([a.signal]).aborted).toBe(true);
  });

  it("adds URL.canParse", () => {
    const g = oldBrowserGlobals();
    installLegacyPolyfills(g);
    const canParse = (g.URL as unknown as { canParse: (u: string, b?: string) => boolean }).canParse;
    expect(canParse("https://makrilltrade.com/a")).toBe(true);
    expect(canParse("/a", "https://makrilltrade.com")).toBe(true);
    expect(canParse("not a url")).toBe(false);
  });

  it("leaves native implementations alone", () => {
    const native = (Promise as unknown as { withResolvers?: unknown }).withResolvers;
    installLegacyPolyfills();
    expect((Promise as unknown as { withResolvers?: unknown }).withResolvers).toBe(native);
  });

  it("worker polyfill source installs withResolvers", () => {
    const P = class extends Promise<unknown> {};
    Object.defineProperty(P, "withResolvers", { value: undefined, configurable: true, writable: true });
    new Function("Promise", PROMISE_WITH_RESOLVERS_SOURCE)(P);
    expect(typeof (P as unknown as { withResolvers: unknown }).withResolvers).toBe("function");
  });
});
