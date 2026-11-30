import type { Database } from "@/integrations/supabase/types";

export type ShiftColleague = Database["public"]["Functions"]["shift_colleagues"]["Returns"][number];

export function groupShiftColleagues(rows: ShiftColleague[]) {
  const groups = new Map<string, { date: string; storeId: string; storeName: string; rows: ShiftColleague[] }>();
  for (const row of rows) {
    const key = `${row.work_date}:${row.store_id}`;
    const group = groups.get(key) ?? { date: row.work_date, storeId: row.store_id, storeName: row.store_name, rows: [] };
    group.rows.push(row);
    groups.set(key, group);
  }
  return [...groups.values()].map(group => ({ ...group, rows: [...group.rows].sort((a, b) => a.start_time.localeCompare(b.start_time) || a.name.localeCompare(b.name, "sv")) }));
}

export function workplaceToday() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function todayColleagueGroups(rows: ShiftColleague[], today: string) {
  return groupShiftColleagues(rows.filter(row => row.work_date === today))
    .filter(group => group.rows.some(row => row.is_self));
}