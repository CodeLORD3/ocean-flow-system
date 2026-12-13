/** Leverantörsuppslag delat mellan klienten och edge-funktioner. */
/** Normaliserad nyckel + alias för leverantörsnamn ("GFA (Göteborgs Fiskauktion)"). */
export function supplierAliasKeys(name: string): string[] {
  const base = name.normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ");
  const keys = new Set<string>([base]);
  const inside = base.match(/\(([^)]+)\)/);
  if (inside) keys.add(inside[1].trim());
  const before = base.replace(/\s*\([^)]*\)\s*/g, " ").trim();
  if (before) keys.add(before);
  return [...keys].filter(Boolean);
}

export function buildSupplierIndex<T extends { id: string; name: string }>(suppliers: T[]) {
  const index = new Map<string, T>();
  suppliers.forEach((s) => {
    supplierAliasKeys(s.name).forEach((k) => {
      if (!index.has(k)) index.set(k, s);
    });
  });
  return index;
}

export function lookupSupplier<T extends { id: string; name: string }>(
  index: Map<string, T>,
  raw: string,
): T | undefined {
  for (const k of supplierAliasKeys(raw)) {
    const hit = index.get(k);
    if (hit) return hit;
  }
  return undefined;
}
