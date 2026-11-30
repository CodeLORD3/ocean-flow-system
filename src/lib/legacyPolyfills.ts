/**
 * Small, targeted polyfills for Chrome 103 (the office iMac). Each one is only
 * installed when the browser lacks the API, so newer browsers are untouched.
 * Only APIs that bundled dependencies actually call unguarded are listed:
 * - Promise.withResolvers, AbortSignal.any: pdfjs-dist (PDF viewer)
 * - URL.canParse: @braintree/sanitize-url inside mermaid (diagrams in documents)
 */
type Resolvers<T> = { promise: Promise<T>; resolve: (v: T | PromiseLike<T>) => void; reject: (r?: unknown) => void };

export const PROMISE_WITH_RESOLVERS_SOURCE = `if (typeof Promise.withResolvers !== "function") {
  Object.defineProperty(Promise, "withResolvers", {
    configurable: true, writable: true,
    value: function withResolvers() {
      var resolve, reject;
      var promise = new this(function (res, rej) { resolve = res; reject = rej; });
      return { promise: promise, resolve: resolve, reject: reject };
    },
  });
}`;

export function installLegacyPolyfills(g: typeof globalThis = globalThis): void {
  const P = g.Promise as PromiseConstructor & { withResolvers?: <T>() => Resolvers<T> };
  if (typeof P.withResolvers !== "function") {
    Object.defineProperty(P, "withResolvers", {
      configurable: true,
      writable: true,
      value: function withResolvers<T>(this: PromiseConstructor): Resolvers<T> {
        let resolve!: Resolvers<T>["resolve"];
        let reject!: Resolvers<T>["reject"];
        const promise = new this<T>((res, rej) => {
          resolve = res;
          reject = rej;
        });
        return { promise, resolve, reject };
      },
    });
  }

  const AS = g.AbortSignal as (typeof AbortSignal & { any?: (s: AbortSignal[]) => AbortSignal }) | undefined;
  if (AS && typeof AS.any !== "function" && typeof g.AbortController === "function") {
    Object.defineProperty(AS, "any", {
      configurable: true,
      writable: true,
      value: function any(signals: Iterable<AbortSignal>): AbortSignal {
        const controller = new g.AbortController();
        const list = Array.from(signals);
        for (const s of list) {
          if (s.aborted) {
            controller.abort(s.reason);
            return controller.signal;
          }
        }
        const onAbort = (e: Event) => {
          for (const s of list) s.removeEventListener("abort", onAbort);
          controller.abort((e.target as AbortSignal).reason);
        };
        for (const s of list) s.addEventListener("abort", onAbort);
        return controller.signal;
      },
    });
  }

  const U = g.URL as (typeof URL & { canParse?: (u: string | URL, b?: string | URL) => boolean }) | undefined;
  if (U && typeof U.canParse !== "function") {
    Object.defineProperty(U, "canParse", {
      configurable: true,
      writable: true,
      value: function canParse(url: string | URL, base?: string | URL): boolean {
        try {
          // eslint-disable-next-line no-new
          new U(url, base);
          return true;
        } catch {
          return false;
        }
      },
    });
  }
}

/** Whether this browser had Promise.withResolvers natively (read before polyfilling), for workers that need their own copy. */
export const HAS_NATIVE_PROMISE_WITH_RESOLVERS =
  typeof (Promise as { withResolvers?: unknown }).withResolvers === "function";

installLegacyPolyfills();
