import { useMemo, useState } from "react";
import { IndustryButton, IndustryRow, SectionLabel, StatusLabel } from "@/components/industry";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { AbsenceSummaryCard } from "@/components/staff/AbsenceSummaryCard";
import { useEmployees } from "@/hooks/useEmployees";
import { useAbsenceAdminYear } from "@/hooks/useAbsenceAdmin";
import { workplaceToday } from "@/lib/shiftColleagues";
import {
  absencePartLabel, absenceStatusInfo, absenceSummary, formatAbsenceNumber, formatCompHours,
  OWN_ABSENCE_FALLBACK_LABEL, summaryHasAbsence,
} from "@/lib/ownAbsence";

import { absenceTimesSummary } from "@/lib/absenceTime";
import { SickPeriodSummary } from "@/components/hr/SickPeriodSummary";

const ALL = "alla";
const swedishDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("sv-SE", { day: "numeric", month: "long", year: "numeric" });

/** Admin: alla anställdas frånvaro med anledning, status och sammanställning. */
export function AbsenceAdminOverview() {
  const today = workplaceToday();
  const [period, setPeriod] = useState(today.slice(0, 7));
  const [personId, setPersonId] = useState(ALL);
  const year = Number(period.slice(0, 4)) || Number(today.slice(0, 4));
  const month = Number(period.slice(5, 7)) || Number(today.slice(5, 7));
  const monthLabel = new Date(`${year}-${String(month).padStart(2, "0")}-15T12:00:00`).toLocaleDateString("sv-SE", { month: "long" });
  const { data, isLoading, error } = useAbsenceAdminYear(year, true);
  const { data: employees = [] } = useEmployees(true);
  const nameOf = useMemo(() => new Map(employees.map((employee) => [employee.id, `${employee.first_name ?? ""} ${employee.last_name ?? ""}`.trim()])), [employees]);
  const compByEmployee = useMemo(() => new Map((data?.comp ?? []).map((row) => [row.employee_id, Number(row.balance_minutes ?? 0)])), [data]);
  const daysByRequest = useMemo(() => {
    const map = new Map<string, NonNullable<typeof data>["absence"]["days"]>();
    for (const day of data?.absence.days ?? []) map.set(day.request_id, [...(map.get(day.request_id) ?? []), day]);
    return map;
  }, [data]);
  const typeName = useMemo(() => new Map((data?.absence.types ?? []).map((type) => [type.id, type.name])), [data]);

  const people = useMemo(() => {
    if (!data) return [];
    const ids = new Set<string>([...data.absence.requests.map((request) => request.employee_id), ...data.comp.map((row) => row.employee_id)]);
    return [...ids].map((id) => ({
      id,
      name: nameOf.get(id) || "Okänd medarbetare",
      summary: absenceSummary({ ...data.absence, employeeIds: [id], year, month, today }),
      comp: compByEmployee.has(id) ? compByEmployee.get(id)! : null,
    })).sort((a, b) => a.name.localeCompare(b.name, "sv"));
  }, [data, nameOf, compByEmployee, year, month, today]);

  const selected = personId === ALL ? null : people.find((person) => person.id === personId) ?? {
    id: personId, name: nameOf.get(personId) || "Okänd medarbetare",
    summary: absenceSummary({ requests: [], days: [], types: [], employeeIds: [personId], year, month, today }), comp: null,
  };
  const selectedRequests = selected && data
    ? data.absence.requests.filter((request) => request.employee_id === selected.id).sort((a, b) => b.start_date.localeCompare(a.start_date))
    : [];
  const options = useMemo(() => {
    const listed = new Map(people.map((person) => [person.id, person.name]));
    for (const employee of employees) if (!listed.has(employee.id)) listed.set(employee.id, nameOf.get(employee.id) || "Okänd medarbetare");
    return [...listed.entries()].sort((a, b) => a[1].localeCompare(b[1], "sv"));
  }, [people, employees, nameOf]);

  return <div className="min-w-0 space-y-4">
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-0"><SectionLabel>Månad och år</SectionLabel><Input type="month" value={period} onChange={(event) => event.target.value && setPeriod(event.target.value)} /></div>
      <div className="min-w-0 flex-1 sm:max-w-xs"><SectionLabel>Person</SectionLabel>
        <Select value={personId} onValueChange={setPersonId}>
          <SelectTrigger className="w-full"><SelectValue placeholder="Alla personer" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Alla personer</SelectItem>
            {options.map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    </div>
    <p className="ind-muted text-sm">Godkänd frånvaro i dagar, del av dag proportionerligt. Kompsaldot är det som står i systemet just nu. Visas bara för admin.</p>
    {isLoading ? <p role="status" className="ind-muted text-sm">Läser frånvaro …</p> :
      error ? <p role="alert" className="text-sm text-destructive">Frånvaron kunde inte hämtas.</p> :
      selected ? <section className="space-y-3" aria-label={`Frånvaro för ${selected.name}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="break-words text-base font-semibold">{selected.name}</h2>
          <IndustryButton variant="ghost" size="touch" onClick={() => setPersonId(ALL)}>Till översikten</IndustryButton>
        </div>
        <div className="max-w-xl"><AbsenceSummaryCard summary={selected.summary} compBalanceMinutes={selected.comp} monthLabel={monthLabel} year={year} /></div>
        <SickPeriodSummary employeeId={selected.id} year={year} />
        <SectionLabel>Frånvaro {year}</SectionLabel>
        {selectedRequests.length === 0 ? <IndustryRow edge="neutral"><p className="ind-muted text-sm">Ingen frånvaro registrerad {year}.</p></IndustryRow> :
          selectedRequests.map((request) => {
            const status = absenceStatusInfo(request.status);
            const part = absencePartLabel(request);
            return <IndustryRow key={request.id} edge={status?.key === "rejected" ? "alert" : status?.key === "pending" ? "accent-2" : "accent"}>
              <div className="flex w-full min-w-0 flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="break-words text-sm font-medium">{typeName.get(request.absence_type_id) ?? OWN_ABSENCE_FALLBACK_LABEL}{part ? ` · ${part}` : ""}</p>
                  <p className="ind-muted text-xs">{swedishDate(request.start_date)}{request.end_date && request.end_date !== request.start_date ? ` till ${swedishDate(request.end_date)}` : !request.end_date ? " och tills vidare" : ""}</p>
                  <p className="ind-muted ind-mono break-words text-xs">Klockslag: {absenceTimesSummary(daysByRequest.get(request.id) ?? [])}</p>
                </div>
                {status && <StatusLabel tone={status.tone}>{status.label}</StatusLabel>}
              </div>
            </IndustryRow>;
          })}
      </section> :
      people.length === 0 ? <IndustryRow edge="neutral"><p className="ind-muted text-sm">Ingen frånvaro och inget kompsaldo registrerat {year}.</p></IndustryRow> :
      <ul className="space-y-2" aria-label="Översikt per person">
        {people.map((person) => <li key={person.id}>
          <IndustryRow edge={summaryHasAbsence(person.summary) ? "accent" : "neutral"}>
            <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium">{person.name}</p>
                <p className="ind-muted break-words text-xs">
                  Sjukdagar {formatAbsenceNumber(person.summary.sick.month)} i {monthLabel}, {formatAbsenceNumber(person.summary.sick.year)} i år
                  {" · "}Semesterdagar {formatAbsenceNumber(person.summary.vacation.month)} i {monthLabel}, {formatAbsenceNumber(person.summary.vacation.year)} i år
                  {person.summary.others.map((row) => ` · ${row.label} ${formatAbsenceNumber(row.daysYear)} i år`).join("")}
                  {person.summary.comp.daysYear > 0 ? ` · Kompledighet ${person.summary.comp.hoursYear > 0 ? `${formatAbsenceNumber(person.summary.comp.hoursYear)} h` : `${formatAbsenceNumber(person.summary.comp.daysYear)} d`} i år` : ""}
                  {" · "}Kompsaldo {person.comp === null ? "saknas" : formatCompHours(person.comp)}
                </p>
              </div>
              <IndustryButton variant="secondary" size="touch" onClick={() => setPersonId(person.id)}>Visa</IndustryButton>
            </div>
          </IndustryRow>
        </li>)}
      </ul>}
  </div>;
}
