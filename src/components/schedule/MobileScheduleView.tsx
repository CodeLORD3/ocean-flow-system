import type { WeekRow } from "@/components/schedule/scheduleViewTypes";
import { MobileDayList } from "@/components/schedule/MobileDayList";
import { IndustryButton } from "@/components/industry";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface Props {
  rows: WeekRow[];
  days: string[];
  today: string;
  weekNumber: number;
  meId: string | null;
  nowMinutes: number;
  loading: boolean;
  stores: { id: string; name: string }[];
  storeFilter: string;
  onStoreFilter: (value: string) => void;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onToday: () => void;
  onShiftClick?: (staffId: string, day: string, shiftId: string) => void;
  onAdd?: (day: string) => void;
}

/** Bara presentation: alla sju dagar följer på varandra, även en tom vecka. */
export function MobileScheduleView({ rows, days, today, weekNumber, meId, loading, stores, storeFilter, onStoreFilter, onPrevWeek, onNextWeek, onToday, onShiftClick, onAdd }: Props) {
  return (
    <div className="min-w-0 space-y-4 pb-8">
      <header className="staff-week-nav sticky top-0 z-20 border-b border-border bg-card px-2 py-2">
        <div className="flex items-center gap-2">
          <IndustryButton variant="ghost" className="h-11 w-11 shrink-0 border border-border p-0" aria-label="Föregående vecka" onClick={onPrevWeek}><ChevronLeft className="h-5 w-5" /></IndustryButton>
          <div className="min-w-0 flex-1 text-center">
            <h1 className="text-base font-semibold">Vecka {weekNumber}</h1>
            <p className="font-mono text-sm tabular-nums text-muted-foreground">{days[0]?.slice(8)}/{days[0]?.slice(5, 7)}–{days[6]?.slice(8)}/{days[6]?.slice(5, 7)}</p>
          </div>
          <IndustryButton variant="ghost" className="h-11 border border-border px-3 text-sm" onClick={onToday}>Idag</IndustryButton>
          <IndustryButton variant="ghost" className="h-11 w-11 shrink-0 border border-border p-0" aria-label="Nästa vecka" onClick={onNextWeek}><ChevronRight className="h-5 w-5" /></IndustryButton>
        </div>
      </header>
      {stores.length > 1 && (
        <Select value={storeFilter} onValueChange={onStoreFilter}>
          <SelectTrigger className="h-11 w-full text-base" aria-label="Välj enhet"><SelectValue placeholder="Alla enheter" /></SelectTrigger>
          <SelectContent><SelectItem value="all">Alla enheter</SelectItem>{stores.map(store => <SelectItem key={store.id} value={store.id}>{store.name}</SelectItem>)}</SelectContent>
        </Select>
      )}
      {loading && <p className="px-3 text-sm text-muted-foreground">Hämtar schemat…</p>}
      <ol aria-label="Veckans dagar" className="divide-y divide-border">
        {days.map(day => (
          <li key={day} className="py-3">
            <h2 className={`px-3 text-base font-semibold ${day === today ? "text-primary" : "text-foreground"}`}>
              {new Date(`${day}T12:00:00`).toLocaleDateString("sv-SE", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, c => c.toUpperCase())}
              {day === today && <span className="ml-2 text-sm">Idag</span>}
            </h2>
            <MobileDayList day={day} rows={rows} meId={meId} selectedShiftId={null} onShiftClick={onShiftClick ? (staffId, date, id) => { if (id) onShiftClick(staffId, date, id); } : undefined} onAdd={onAdd ? (_staffId, date) => onAdd(date) : undefined} />
          </li>
        ))}
      </ol>
    </div>
  );
}
