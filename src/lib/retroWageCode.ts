/** Efterjusteringsrader i perioden utan aktiv Fortnox-löneart stoppar export — koden gissas aldrig. */
export function retroWageCodeMissing(
  lines: { line_type: string; source_type?: string | null }[],
  map: { line_type: string; active: boolean }[],
): boolean {
  const hasRetro = lines.some((l) => l.line_type === "EFTERJUSTERING" || l.source_type === "payroll_retro");
  return hasRetro && !map.some((m) => m.line_type === "EFTERJUSTERING" && m.active);
}
