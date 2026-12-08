import { unitHasSales } from "@/lib/unitTypes";
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { CalendarRange, ChevronLeft, ChevronRight, Plus, Table2, CalendarDays, Upload, Copy, FilePlus2, AlertTriangle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useStores } from "@/hooks/useStores";
import { useStaff } from "@/hooks/useStaff";
import { usePlannedShiftsRange, useImportedShiftsRange } from "@/hooks/usePlannedShifts";
import { useShiftsRange } from "@/hooks/useStaffShifts";
import { useAbsenceRequestsInRange, useAbsenceTypes } from "@/hooks/useAbsence";
import { useAvailability } from "@/hooks/useSchedule";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useActorNames } from "@/hooks/useActorNames";
import { weekdayOf } from "@/lib/schedule";
import { absenceMarkData, unavailableMarkData } from "@/components/schedule/ScheduleMark";
import { useStaffAuth } from "@/contexts/StaffAuthContext";
import { staffLevelOf } from "@/lib/staffModuleAccess";
import { PlannedShiftDialog } from "@/components/livestaff/PlannedShiftDialog";
import { StaffAccessDialog } from "@/components/staff/StaffAccessDialog";
import { StaffSalaryDialog } from "@/components/staff/StaffSalaryDialog";
import { useEffectiveRates } from "@/hooks/useSalaryHistory";
import { usePayrollOverhead, useStoreRevenueRange } from "@/hooks/useStaffKpi";
import { useMinuteTick } from "@/hooks/useLiveStaff";
import { buildActualMap, localDay, hhmm } from "@/lib/scheduleCompare";
import { dateKey, type PlannedShiftRow } from "@/lib/liveStaff";
import { formatHm, formatKrPrel, formatDecimalHours, storeMonocode, minutesOfTime } from "@/lib/scheduleFormat";
import { DayLaneView } from "@/components/schedule/DayLaneView";
import { WeekGridView } from "@/components/schedule/WeekGridView";
import { ShiftInspector, type ShiftInspectorData } from "@/components/schedule/ShiftInspector";
import { coveragePerDay, coveragePerHour, dailyRestViolations, staffingGap, weeklyRestHours } from "@/lib/scheduleRules";
import { useDeletePlannedShift } from "@/hooks/usePlannedShifts";
import { SegmentSwitch } from "@/components/staff/ui";
import { StaffPageShell, StaffMetric } from "@/components/staff/StaffPageShell";
import type { AbsenceMark, ActualMark, ComingGoingEvent, DayCell, ShiftCellItem, WeekRow } from "@/components/schedule/scheduleViewTypes";
import { ScheduleImportDialog } from "@/components/schedule/ScheduleImportDialog";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { useIsMobile } from "@/hooks/use-mobile";
import { MobileScheduleView } from "@/components/schedule/MobileScheduleView";
import { OwnPublishedShifts } from "@/components/staff/OwnPublishedShifts";

const DAY_NAMES = ["Mån", "Tis", "Ons", "Tors", "Fre", "Lör", "Sön"];

function mondayOf(day: string): Date {
  const date = new Date(`${day}T12:00:00`);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return date;
}

function shiftMinutes(shift: PlannedShiftRow): number {
  return Math.max(0, minutesOfTime(shift.end_time) - minutesOfTime(shift.start_time));
}

function isoWeek(date: Date): number {
  const value = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  value.setUTCDate(value.getUTCDate() - ((value.getUTCDay() + 6) % 7) + 3);
  const firstThursday = new Date(Date.UTC(value.getUTCFullYear(), 0, 4));
  firstThursday.setUTCDate(firstThursday.getUTCDate() - ((firstThursday.getUTCDay() + 6) % 7) + 3);
  return 1 + Math.round((value.getTime() - firstThursday.getTime()) / (7 * 24 * 3600 * 1000));
}

function dateRange(anchor: string): string[] {
  const monday = mondayOf(anchor);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday);
    date.setDate(date.getDate() + index);
    return dateKey(date);
  });
}

function capForStaff(staff: any): number | null {
  const explicitHours = Number(staff.weekly_hours ?? staff.hours_per_week ?? staff.contracted_hours);
  if (Number.isFinite(explicitHours) && explicitHours > 0) return Math.round(explicitHours * 60);
  const rate = Number(staff.employment_rate ?? staff.employment_percentage);
  if (Number.isFinite(rate) && rate > 0) return Math.round(40 * 60 * (rate > 1 ? rate / 100 : rate));
  return null;
}

export default function StaffSchedule() {
  const [anchor, setAnchor] = useState(() => dateKey());
  const [storeFilter, setStoreFilter] = useState("all");
  const [cityFilter, setCityFilter] = useState("all");
  const [view, setView] = useState<"week" | "day">("week");
  const [dayViewDate, setDayViewDate] = useState(() => dateKey());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogDay, setDialogDay] = useState(() => dateKey());
  const [dialogStore, setDialogStore] = useState<string | null>(null);
  const [editing, setEditing] = useState<PlannedShiftRow | null>(null);
  const [salaryStaff, setSalaryStaff] = useState<any | null>(null);
  const [accessStaff, setAccessStaff] = useState<any | null>(null);
  const [selectedShiftId, setSelectedShiftId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const importStoreId = storeFilter !== "all" ? storeFilter : null;
  const isMobile = useIsMobile();

  const { data: stores = [] } = useStores(true);
  const { data: staff = [], isLoading: staffLoading } = useStaff();
  const days = useMemo(() => dateRange(anchor), [anchor]);
  const selectedDay = view === "day" ? dayViewDate : days[0];
  const { data: ownPlanned = [], isLoading: plannedLoading } = usePlannedShiftsRange(days[0], days[6], storeFilter === "all" ? null : storeFilter);
  const { data: imported = [] } = useImportedShiftsRange(days[0], days[6], storeFilter === "all" ? null : storeFilter);
  const planned = useMemo(() => {
    const seen = new Set(ownPlanned.map((s) => `${s.staff_id}|${s.shift_date}|${s.start_time.slice(0, 5)}`));
    return [...ownPlanned, ...imported.filter((s) => !seen.has(`${s.staff_id}|${s.shift_date}|${s.start_time}`))];
  }, [ownPlanned, imported]);
  const { staff: me } = useStaffAuth();
  const readOnly = staffLevelOf(me) === "employee";
  const { data: actualShifts = [] } = useShiftsRange(days[0], days[6], storeFilter === "all" ? null : storeFilter);
  // Hela veckan, alla butiker: frånvaron gäller personen oavsett var den registrerades.
  const { data: absenceRequests = [] } = useAbsenceRequestsInRange(days[0], days[6]);
  const { data: absenceTypes = [] } = useAbsenceTypes();
  const { data: availability = [] } = useAvailability();
  const { nameOf } = useActorNames();
  // Frånvaro lagras per anställd (employees.id); schemat visar personal (staff.id).
  const { data: empToStaff = new Map<string, string>() } = useQuery({
    queryKey: ["employee-staff-map"],
    queryFn: async () => {
      const { data, error } = await supabase.from("employees").select("id, staff_id").not("staff_id", "is", null);
      if (error) throw error;
      return new Map((data ?? []).map((r: any) => [r.id as string, r.staff_id as string]));
    },
  });
  const now = useMinuteTick();
  const actualMap = useMemo(() => buildActualMap(actualShifts, now.getTime()), [actualShifts, now]);
  const rates = useEffectiveRates(days[0]);
  const overhead = usePayrollOverhead();
  const revenue = useStoreRevenueRange(days[0], days[6]);
  const rateMap = rates.data ?? new Map<string, number | null>();
  const costFactor = 1 + Math.max(0, overhead.data ?? 0) / 100;
  const deleteShift = useDeletePlannedShift();

  const storeById = useMemo(() => new Map(stores.map((store: any) => [store.id, store])), [stores]);
  const storeName = (id: string | null) => (id ? (storeById.get(id) as any)?.name ?? "Ingen enhet" : "Ingen enhet");
  const cities = useMemo(() => Array.from(new Set(stores.map((store: any) => store.city).filter(Boolean))).sort() as string[], [stores]);
  const scopeStoreIds = useMemo(() => {
    if (storeFilter !== "all") return [storeFilter];
    return stores.filter((store: any) => cityFilter === "all" || store.city === cityFilter).map((store: any) => store.id as string);
  }, [stores, storeFilter, cityFilter]);

  const filteredStaff = useMemo(() => {
    const plannedIds = new Set(planned.map((shift) => shift.staff_id));
    return staff.filter((person: any) => {
      if (plannedIds.has(person.id)) return true;
      if (storeFilter !== "all") return person.store_id === storeFilter || (person.allowed_store_ids ?? []).includes(storeFilter);
      if (cityFilter === "all") return true;
      const ids: string[] = [...(person.store_id ? [person.store_id] : []), ...(person.allowed_store_ids ?? [])];
      return ids.some((id) => (storeById.get(id) as any)?.city === cityFilter);
    });
  }, [staff, planned, storeFilter, cityFilter, storeById]);

  const visibleStaffIds = useMemo(() => new Set(filteredStaff.map((person: any) => person.id)), [filteredStaff]);
  const visibleShifts = useMemo(() => planned.filter((shift) => visibleStaffIds.has(shift.staff_id)), [planned, visibleStaffIds]);
  const absenceMap = useMemo(() => {
    const map = new Map<string, AbsenceMark[]>();
    const names = new Map(absenceTypes.map((type) => [type.id, type.name]));
    const typeById = new Map(absenceTypes.map((type) => [type.id, type]));
    const push = (key: string, mark: AbsenceMark) => map.set(key, [...(map.get(key) ?? []), mark]);
    // Chefsnivå kopplar anställd → personal; övrig personal ser som tidigare.
    const sid = (employeeId: string) => (readOnly ? employeeId : empToStaff.get(employeeId) ?? employeeId);
    // Chefsnivå: Ej tillgänglig överst, samma markering som i schemaplaneringen.
    if (!readOnly) {
      availability
        .filter((a) => a.type === "otillganglig" && visibleStaffIds.has(sid(a.employee_id)))
        .forEach((a) => {
          days.forEach((day) => {
            if (a.date ? a.date === day : a.weekday === weekdayOf(day)) {
              push(`${sid(a.employee_id)}|${day}`, { label: "Ej tillgänglig", status: "approved", mark: unavailableMarkData(a as never, nameOf) });
            }
          });
        });
    }
    absenceRequests
      .filter((request) => ["pending", "approved", "auto_approved"].includes(request.status))
      .filter((request) => visibleStaffIds.has(sid(request.employee_id)))
      .forEach((request) => {
        const type = typeById.get(request.absence_type_id);
        const from = request.date_from ?? request.start_date;
        const end0 = request.date_to ?? request.end_date;
        // Chefsnivå visar pågående sjukfrånvaro varje dag; övrig personal ser som tidigare.
        const to = end0 ?? (!readOnly && type?.is_sick ? days[6] : from);
        const cursor = new Date(`${from}T12:00:00`);
        const end = new Date(`${to}T12:00:00`);
        while (cursor <= end) {
          const day = dateKey(cursor);
          if (days.includes(day)) {
            const mark: AbsenceMark = { label: names.get(request.absence_type_id) ?? "Frånvaro", status: request.status };
            if (!readOnly) mark.mark = absenceMarkData(request, type, nameOf);
            push(`${sid(request.employee_id)}|${day}`, mark);
          }
          cursor.setDate(cursor.getDate() + 1);
        }
      });
    return map;
  }, [absenceRequests, absenceTypes, visibleStaffIds, days, readOnly, availability, nameOf, empToStaff]);

  /** Dygnsvila per pass — nyckeln är passets id. */
  const restMap = useMemo(() => dailyRestViolations(visibleShifts), [visibleShifts]);

  const costForShift = (shift: PlannedShiftRow): number | null => {
    const rate = rateMap.get(shift.staff_id);
    if (rate === null || rate === undefined || !Number.isFinite(rate)) return null;
    return (shiftMinutes(shift) / 60) * rate * costFactor;
  };

  const rows = useMemo<WeekRow[]>(() => {
    const shiftsByCell = new Map<string, PlannedShiftRow[]>();
    visibleShifts.forEach((shift) => {
      const key = `${shift.staff_id}|${shift.shift_date}`;
      shiftsByCell.set(key, [...(shiftsByCell.get(key) ?? []), shift]);
    });
    return filteredStaff.map((person: any) => {
      const personShifts = visibleShifts.filter((shift) => shift.staff_id === person.id);
      const weekMinutes = personShifts.reduce((total, shift) => total + shiftMinutes(shift), 0);
      const capMinutes = capForStaff(person);
      const costValues = personShifts.map(costForShift);
      const costPrel = costValues.some((cost) => cost !== null) ? costValues.reduce((total, cost) => total + (cost ?? 0), 0) : null;
      const cells: DayCell[] = days.map((day) => {
        const cellShifts = shiftsByCell.get(`${person.id}|${day}`) ?? [];
        const actual = actualMap.get(`${person.id}|${day}`) ?? null;
        const shifts: ShiftCellItem[] = cellShifts.map((shift) => {
          const rule = restMap.get(shift.id) ?? null;
          return {
            shift,
            code: "PASS",
            storeName: storeName(shift.store_id),
            status: rule ? "violation" : "published",
            violation: rule?.short ?? null,
            costPrel: costForShift(shift),
          };
        });
        return {
          day,
          shifts,
          absences: absenceMap.get(`${person.id}|${day}`) ?? [],
          actual: actual as ActualMark | null,
          plannedMinutes: cellShifts.reduce((total, shift) => total + shiftMinutes(shift), 0),
        };
      });
      const homeName = person.store_id ? storeName(person.store_id) : person.workplace ?? "Ingen hemmaenhet";
      return {
        staffId: person.id,
        name: `${person.first_name ?? ""} ${person.last_name ?? ""}`.trim() || "Namnlös personal",
        secondary: `${homeName}${person.workplace ? ` · ${person.workplace}` : ""}`,
        avatarUrl: person.profile_image_url ?? null,
        weekMinutes,
        capMinutes,
        extraMinutes: capMinutes ? Math.max(0, weekMinutes - capMinutes) : 0,
        costPrel,
        cells,
      };
    });
  }, [filteredStaff, visibleShifts, days, actualMap, absenceMap, rateMap, costFactor, storeById]);

  const weekMinutes = rows.reduce((total, row) => total + row.weekMinutes, 0);
  const weekCost = rows.reduce((total, row) => total + (row.costPrel ?? 0), 0);
  const actualMinutes = Array.from(actualMap.values()).reduce((total, value) => total + value.minutes, 0);
  const missingRates = rows.filter((row) => row.costPrel === null && row.weekMinutes > 0).length;
  const totalRevenue = revenue.data ? scopeStoreIds.reduce((total, id) => total + days.reduce((sum, day) => sum + (revenue.data?.get(`${id}|${day}`)?.amount ?? 0), 0), 0) : null;
  const laborRatio = totalRevenue && totalRevenue > 0 && weekCost > 0 ? (weekCost / totalRevenue) * 100 : null;
  const extraCount = rows.filter((row) => row.extraMinutes > 0).length;

  const openDialog = (staffId: string | null, day: string, shiftId?: string) => {
    if (readOnly || shiftId?.startsWith("imp:")) return;
    const shift = shiftId ? visibleShifts.find((item) => item.id === shiftId) ?? null : null;
    setDialogDay(day);
    setDialogStore(shift?.store_id ?? (storeFilter === "all" ? stores[0]?.id ?? null : storeFilter));
    setEditing(shift);
    setDialogOpen(true);
  };

  /** Klick på ett pass väljer det i panelen; klick på tom cell planerar nytt. */
  const handleShiftClick = (staffId: string, day: string, shiftId?: string) => {
    if (shiftId) {
      setSelectedShiftId((current) => (current === shiftId ? null : shiftId));
      return;
    }
    setSelectedShiftId(null);
    if (!readOnly) openDialog(staffId, day);
  };

  const shiftPeriod = (delta: number) => {
    const next = new Date(`${anchor}T12:00:00`);
    next.setDate(next.getDate() + delta * 7);
    const nextKey = dateKey(next);
    setAnchor(nextKey);
    setDayViewDate(nextKey);
  };

  const dayEvents = useMemo<ComingGoingEvent[]>(() => {
    return actualShifts
      .filter((shift) => localDay(shift.clocked_in_at) === selectedDay || (shift.clocked_out_at && localDay(shift.clocked_out_at) === selectedDay))
      .flatMap((shift) => {
        const person = staff.find((item: any) => item.id === shift.staff_id) as any;
        const name = person ? `${person.first_name} ${person.last_name}` : "Okänd personal";
        const events: ComingGoingEvent[] = [];
        if (localDay(shift.clocked_in_at) === selectedDay) events.push({ minutes: minutesOfTime(hhmm(shift.clocked_in_at)), kind: "in", name, storeCode: storeMonocode(storeName(shift.store_id)), consequence: null });
        if (shift.clocked_out_at && localDay(shift.clocked_out_at) === selectedDay) events.push({ minutes: minutesOfTime(hhmm(shift.clocked_out_at)), kind: "out", name, storeCode: storeMonocode(storeName(shift.store_id)), consequence: null });
        return events;
      })
      .sort((a, b) => a.minutes - b.minutes);
  }, [actualShifts, selectedDay, staff, storeById]);

  const coverage = useMemo(() => coveragePerDay(visibleShifts, days), [visibleShifts, days]);
  const hourCoverage = useMemo(() => coveragePerHour(visibleShifts, selectedDay, 4, 20), [visibleShifts, selectedDay]);
  const gap = useMemo(() => staffingGap(hourCoverage), [hourCoverage]);

  /** Panelen till höger: valt pass med enheter, avtal, kronor och vilotider. */
  const inspectorData = useMemo<ShiftInspectorData | null>(() => {
    if (!selectedShiftId) return null;
    const shift = visibleShifts.find((item) => item.id === selectedShiftId);
    if (!shift) return null;
    const person = staff.find((item: any) => item.id === shift.staff_id) as any;
    const personName = person ? `${person.first_name ?? ""} ${person.last_name ?? ""}`.trim() : "Okänd personal";
    const sameDay = visibleShifts
      .filter((item) => item.staff_id === shift.staff_id && item.shift_date === shift.shift_date)
      .sort((a, b) => minutesOfTime(a.start_time) - minutesOfTime(b.start_time));
    const row = rows.find((item) => item.staffId === shift.staff_id);
    const costPrel = sameDay.map(costForShift).some((value) => value !== null)
      ? sameDay.reduce((total, item) => total + (costForShift(item) ?? 0), 0)
      : null;
    return {
      shiftId: shift.id,
      staffName: personName,
      dayLabel: new Date(`${shift.shift_date}T12:00:00`).toLocaleDateString("sv-SE", { weekday: "long", day: "numeric", month: "short" }),
      timeLabel: `${sameDay[0].start_time.slice(0, 5)}–${sameDay[sameDay.length - 1].end_time.slice(0, 5)}`,
      segments: sameDay.map((item) => ({
        id: item.id,
        storeName: storeName(item.store_id),
        costCentre: (storeById.get(item.store_id ?? "") as any)?.cost_center ?? null,
        from: item.start_time.slice(0, 5),
        to: item.end_time.slice(0, 5),
        isHome: !!person?.store_id && item.store_id === person.store_id,
      })),
      costPrel,
      obPrel: null,
      weekMinutes: row?.weekMinutes ?? 0,
      capMinutes: row?.capMinutes ?? null,
      agreementArea: person?.agreement_area ?? null,
      rule: restMap.get(shift.id) ?? null,
      weeklyRest: weeklyRestHours(visibleShifts, shift.staff_id, days),
    };
  }, [selectedShiftId, visibleShifts, staff, rows, restMap, days, storeById]);

  const emptyState = visibleShifts.length === 0 && !plannedLoading && !staffLoading;
  const violationCount = restMap.size;

  // Telefon: anställda ser bara enheter de hör till eller som har pass i veckan.
  const mobileStores = useMemo(() => {
    if (!readOnly) return stores.map((store: any) => ({ id: store.id as string, name: store.name as string }));
    const ids = new Set<string>([...(me?.store_id ? [me.store_id] : []), ...((me?.allowed_store_ids ?? []) as string[]), ...planned.map((shift) => shift.store_id).filter(Boolean) as string[]]);
    if (storeFilter !== "all") ids.add(storeFilter);
    return stores.filter((store: any) => ids.has(store.id)).map((store: any) => ({ id: store.id as string, name: store.name as string }));
  }, [readOnly, stores, me, planned, storeFilter]);

  return (
    <motion.main initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="staff-light h-full min-h-0 max-md:h-auto">
      {readOnly && <div className="border-b border-border p-4">
        <OwnPublishedShifts from={days[0]} to={days[6]} outsideStoreId={storeFilter === "all" ? null : storeFilter}
          title={storeFilter === "all" ? "Dina pass i alla butiker" : "Dina pass i andra butiker"} />
      </div>}
      {isMobile ? (
        <MobileScheduleView
          rows={rows}
          days={days}
          today={dateKey()}
          weekNumber={isoWeek(mondayOf(anchor))}
          meId={me?.id ?? null}
          nowMinutes={now.getHours() * 60 + now.getMinutes()}
          loading={plannedLoading || staffLoading}
          stores={mobileStores}
          storeFilter={storeFilter}
          onStoreFilter={(value) => { setCityFilter("all"); setStoreFilter(value); }}
          onPrevWeek={() => shiftPeriod(-1)}
          onNextWeek={() => shiftPeriod(1)}
          onToday={() => { const today = dateKey(); setAnchor(today); setDayViewDate(today); }}
          onShiftClick={readOnly ? undefined : (staffId, day, shiftId) => handleShiftClick(staffId, day, shiftId)}
          onAdd={readOnly ? undefined : (day) => openDialog(null, day)}
        />
      ) : (
      <StaffPageShell
        label="Personal & schema"
        title={view === "day" ? "Schema · dagvy" : `Vecka ${isoWeek(mondayOf(anchor))}`}
        meta={
          view === "day"
            ? `${new Date(`${selectedDay}T12:00:00`).toLocaleDateString("sv-SE", { weekday: "long", day: "numeric", month: "long" })} · ${storeFilter === "all" ? "Alla enheter" : storeName(storeFilter)}`
            : `${days[0]} – ${days[6]}`
        }
        actions={
          <>
            <SegmentSwitch<"week" | "day">
              value={view}
              onChange={(next) => { setView(next); if (next === "day") setDayViewDate(days[0]); }}
              ariaLabel="Välj schemavy"
              options={[{ value: "week", label: "Vecka" }, { value: "day", label: "Dag" }]}
            />
            {readOnly ? null : <>
            <button
              type="button"
              className="sl-btn"
              disabled={!importStoreId}
              title={storeFilter === "all" ? "Välj en enhet först" : undefined}
              onClick={() => setImportOpen(true)}
            >
              <Upload size={15} /> Importera schema
            </button>
            <button type="button" className="sl-btn sl-btn--primary" onClick={() => openDialog(null, selectedDay)}><Plus size={15} /> Planera pass</button>
            </>}
          </>
        }
        metrics={
          <>
            <StaffMetric label="Schemalagda timmar" value={formatDecimalHours(weekMinutes)} hint={`arbetad ${formatHm(actualMinutes)}`} />
            {readOnly ? null : <StaffMetric
              label="Lönekostnad"
              value={weekCost > 0 ? formatKrPrel(weekCost) : "—"}
              hint={scopeStoreIds.every((id) => !unitHasSales(storeById.get(id) as any)) ? "preliminär" : laborRatio === null ? "omsättning saknas" : `${laborRatio.toFixed(1)} % av omsättning`}
            />}
            <StaffMetric
              label="Kräver åtgärd"
              value={violationCount + extraCount + missingRates}
              tone={violationCount ? "alert" : extraCount || missingRates ? "warn" : "neutral"}
              hint={violationCount ? `${violationCount} vilotid` : extraCount ? `${extraCount} över avtal` : missingRates ? `${missingRates} utan lön` : "inget akut"}
            />
          </>
        }
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              <button type="button" className="sl-btn sl-btn--icon" onClick={() => shiftPeriod(-1)} aria-label="Föregående vecka"><ChevronLeft size={17} /></button>
              <Input type="date" aria-label="Välj datum" className="h-9 w-[150px] rounded-lg border-[var(--sl-line)] bg-white text-[14px]" value={view === "day" ? dayViewDate : anchor} onChange={(event) => { const value = event.target.value || dateKey(); setAnchor(value); setDayViewDate(value); }} />
              <button type="button" className="sl-btn sl-btn--icon" onClick={() => shiftPeriod(1)} aria-label="Nästa vecka"><ChevronRight size={17} /></button>
            </div>
            <button type="button" className="sl-btn" onClick={() => { const today = dateKey(); setAnchor(today); setDayViewDate(today); }}>Idag</button>
            <span className="mx-1 hidden h-6 w-px bg-[var(--sl-line)] sm:block" aria-hidden="true" />
            <Select value={cityFilter} onValueChange={(value) => { setCityFilter(value); setStoreFilter("all"); }}>
              <SelectTrigger className="h-9 w-40 rounded-lg border-[var(--sl-line)] bg-white text-[14px]"><SelectValue placeholder="Alla städer" /></SelectTrigger>
              <SelectContent><SelectItem value="all">Alla städer</SelectItem>{cities.map((city) => <SelectItem key={city} value={city}>{city}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={storeFilter} onValueChange={setStoreFilter}>
              <SelectTrigger className="h-9 w-48 rounded-lg border-[var(--sl-line)] bg-white text-[14px]"><SelectValue placeholder="Alla enheter" /></SelectTrigger>
              <SelectContent><SelectItem value="all">Alla enheter</SelectItem>{stores.filter((store: any) => cityFilter === "all" || store.city === cityFilter).map((store: any) => <SelectItem key={store.id} value={store.id}>{store.name}</SelectItem>)}</SelectContent>
            </Select>
            {overhead.data ? <span className="sl-pill sl-pill--neutral">Påslag {overhead.data} %</span> : null}
          </div>
        }
        side={
          inspectorData ? (
            <ShiftInspector
              data={inspectorData}
              onClose={() => setSelectedShiftId(null)}
              onEdit={() => {
                const shift = visibleShifts.find((item) => item.id === inspectorData.shiftId);
                if (shift) openDialog(shift.staff_id, shift.shift_date, shift.id);
              }}
              onDelete={() => {
                if (readOnly || inspectorData.shiftId.startsWith("imp:")) return;
                deleteShift.mutate(inspectorData.shiftId);
                setSelectedShiftId(null);
              }}
            />
          ) : undefined
        }
      >
        <section className="overflow-hidden" aria-label="Schema">
            {emptyState ? (
              <div className="flex flex-col items-center px-6 py-14 text-center">
                <span className="sl-kpi__icon sl-kpi__icon--blue" aria-hidden="true"><CalendarRange size={22} /></span>
                <h2 className="sl-h2 mt-4">Ingen planering för vecka {isoWeek(mondayOf(anchor))}</h2>
                <p className="mt-1 max-w-md text-[14px] sl-muted">Lägg till ett pass eller importera ett schema för att komma igång.</p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <button type="button" className="sl-btn sl-btn--primary" onClick={() => openDialog(null, days[0])}><Plus size={15} /> Börja tomt</button>
                  <button type="button" className="sl-btn" onClick={() => window.location.assign("/schedule-planner")}><Upload size={15} /> Importera schema</button>
                  <button type="button" className="sl-btn sl-btn--ghost" onClick={() => shiftPeriod(-1)}><Copy size={15} /> Föregående vecka</button>
                </div>
              </div>
            ) : view === "week" ? (
              <WeekGridView
                rows={rows}
                days={days}
                today={dateKey()}
                coverage={coverage}
                selectedShiftId={selectedShiftId}
                onShiftClick={handleShiftClick}
                onSalaryClick={readOnly ? () => {} : (id) => setSalaryStaff(staff.find((person: any) => person.id === id) ?? null)}
                storeName={storeName}
                onAdd={readOnly ? undefined : (_staffId, day) => openDialog(null, day)}
              />
            ) : (
              <div className="ind p-3">
                <DayLaneView
                  day={selectedDay}
                  rows={rows}
                  events={dayEvents}
                  coverage={hourCoverage}
                  gap={gap}
                  selectedShiftId={selectedShiftId}
                  onShiftClick={handleShiftClick}
                  onAdd={(staffId, day) => !readOnly && openDialog(staffId, day)}
                  canAdd={!readOnly}
                  nowMinutes={selectedDay === dateKey() ? now.getHours() * 60 + now.getMinutes() : null}
                />
              </div>
            )}
            {!emptyState && rows.length > 0 ? (
              <footer className="flex flex-wrap items-center gap-4 border-t border-[var(--sl-line)] px-4 py-3 text-[13px] sl-muted">
                <span className="flex items-center gap-2"><span className="sl-status-dot" style={{ background: "var(--sl-blue-ink)" }} /> Planerat</span>
                <span className="flex items-center gap-2"><span className="sl-status-dot" style={{ background: "var(--sl-green-ink)" }} /> Stämplat</span>
                <span className="flex items-center gap-2"><span className="sl-status-dot" style={{ background: "var(--sl-red-ink)" }} /> Bryter vilotid</span>
                <span className="sl-faint">Enheter visas som grå kod, färg betyder status</span>
                {missingRates > 0 ? <span className="flex items-center gap-2 text-[var(--sl-red-ink)]"><AlertTriangle size={13} /> {missingRates} person(er) saknar löneunderlag</span> : null}
              </footer>
            ) : null}
        </section>
      </StaffPageShell>
      )}


      <PlannedShiftDialog open={dialogOpen} onOpenChange={setDialogOpen} storeId={dialogStore ?? stores[0]?.id ?? ""} storeName={storeName(dialogStore)} day={dialogDay} editing={editing} />
      {importOpen && importStoreId ? (
        <ScheduleImportDialog
          open={importOpen}
          onOpenChange={setImportOpen}
          storeId={importStoreId}
          legalEntityId={(storeById.get(importStoreId) as any)?.legal_entity_id ?? null}
          anchor={days[0]}
        />
      ) : null}
      {/* Telefon: sidopanelen visas inte, så valt pass öppnas som ett blad nerifrån. */}
      <Drawer open={isMobile && !!inspectorData} onOpenChange={(open) => !open && setSelectedShiftId(null)}>
        <DrawerContent className="max-h-[85vh]">
          <DrawerTitle className="sr-only">Valt pass</DrawerTitle>
          <div className="staff-light overflow-y-auto p-4">
            {inspectorData ? (
              <ShiftInspector
                data={inspectorData}
                onClose={() => setSelectedShiftId(null)}
                onEdit={() => {
                  const shift = visibleShifts.find((item) => item.id === inspectorData.shiftId);
                  setSelectedShiftId(null);
                  if (shift) openDialog(shift.staff_id, shift.shift_date, shift.id);
                }}
                onDelete={() => {
                  if (readOnly || inspectorData.shiftId.startsWith("imp:")) return;
                  deleteShift.mutate(inspectorData.shiftId);
                  setSelectedShiftId(null);
                }}
              />
            ) : null}
          </div>
        </DrawerContent>
      </Drawer>
      <StaffSalaryDialog open={!!salaryStaff} onOpenChange={(open) => !open && setSalaryStaff(null)} staff={salaryStaff} />
      <StaffAccessDialog open={!!accessStaff} onOpenChange={(open) => !open && setAccessStaff(null)} staff={accessStaff} />
    </motion.main>
  );
}
