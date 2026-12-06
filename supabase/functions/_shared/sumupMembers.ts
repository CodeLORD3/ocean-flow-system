/** Only explicit member fields are retained; API bodies and credentials never escape. */
export function memberLabels(input: unknown): { user_id: string; label: string }[] {
  const root = input && typeof input === 'object' ? input as Record<string, unknown> : {};
  const rows = Array.isArray(input) ? input : Array.isArray(root.members) ? root.members : Array.isArray(root.items) ? root.items : [];
  return rows.flatMap(value => {
    if (!value || typeof value !== 'object') return [];
    const row = value as Record<string, unknown>;
    const user = row.user && typeof row.user === 'object' ? row.user as Record<string, unknown> : row;
    const id = row.user_id ?? user.user_id ?? user.id;
    const name = [user.first_name, user.last_name].filter(v => typeof v === 'string' && v.trim()).join(' ').trim();
    const label = name || user.name || user.email;
    return typeof id === 'string' && typeof label === 'string' && label.trim() ? [{ user_id: id, label: label.trim().slice(0, 255) }] : [];
  });
}

export async function fetchMemberLabels(merchantCode: string, key: string, request: typeof fetch = fetch) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await request(`https://api.sumup.com/v0.1/merchants/${encodeURIComponent(merchantCode)}/members`, {
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' }, signal: controller.signal,
    });
    if ([401, 403, 404].includes(response.status)) return { requires_permission: true, http_status: response.status, labels: [] };
    if (!response.ok) throw new Error(`Medlemsuppslag misslyckades (HTTP ${response.status})`);
    return { requires_permission: false, http_status: response.status, labels: memberLabels(await response.json()) };
  } finally { clearTimeout(timeout); }
}