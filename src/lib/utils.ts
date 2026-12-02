import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// Newer viewport units (dvh/svh/lvh…) are written as a vh fallback plus a
// `supports-[height:100dvh]:` override, so Chrome < 108 still gets a height.
// tailwind-merge treats the override as a separate modifier, so a later plain
// class (e.g. a caller's `max-h-[80vh]`) would remove only the fallback and the
// override would keep winning. Drop such overrides so callers still win exactly
// as they did before the fallback existed.
const VIEWPORT_SUPPORTS = /^supports-\[(?:height|width):100[dsl]v[hw]\]:/;

function dropOverriddenViewportSupports(merged: string): string {
  const tokens = merged.split(" ");
  if (!tokens.some((t) => VIEWPORT_SUPPORTS.test(t))) return merged;
  return tokens
    .filter((token, i) => {
      if (!VIEWPORT_SUPPORTS.test(token)) return true;
      const base = token.replace(VIEWPORT_SUPPORTS, "");
      for (let j = i + 1; j < tokens.length; j++) {
        const later = tokens[j];
        if (VIEWPORT_SUPPORTS.test(later)) continue;
        if (twMerge(base, later) === later) return false;
      }
      return true;
    })
    .join(" ");
}

export function cn(...inputs: ClassValue[]) {
  return dropOverriddenViewportSupports(twMerge(clsx(inputs)));
}
