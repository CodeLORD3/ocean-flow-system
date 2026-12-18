import { useEffect, useMemo, useState } from "react";
import { useAbsencePrefillShifts } from "@/hooks/useAbsenceTimes";
import { absenceClock, absenceHoursFromTimes, absenceShiftFor, absenceTimeText, absenceTimesValid } from "@/lib/absenceTime";

/**
 * Starttid och sluttid i en frånvaroregistrering. Förifylls från första dagens
 * schemalagda pass, annars från redan sparade tider. Klockslag krävs alltid:
 * saknas pass måste de fyllas i för hand. Samma regler i alla dialoger.
 */
export function useAbsenceTimeDraft(input: {
  active: boolean;
  employeeId: string | null | undefined;
  from: string;
  /** Sista dag, tomt eller null vid en enda dag. */
  to?: string | null;
  initialStart?: string | null;
  initialEnd?: string | null;
  extentPct?: number;
  /** Pågående frånvaro utan slutdatum: kravet på faktiska klockslag vid del av dag gäller inte. */
  ongoing?: boolean;
}) {
  const { active, employeeId, from, to, initialStart, initialEnd, extentPct = 100, ongoing = false } = input;
  const shifts = useAbsencePrefillShifts(employeeId, from, to, active);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [touched, setTouched] = useState(false);
  const firstShift = useMemo(() => (shifts.data ? absenceShiftFor(shifts.data, from) : null), [shifts.data, from]);
  const savedStart = absenceClock(initialStart);
  const savedEnd = absenceClock(initialEnd);
  const resetKey = `${active}|${employeeId ?? ""}|${from}|${savedStart}|${savedEnd}`;
  const shiftStart = firstShift ? absenceClock(firstShift.start_time) : "";
  const shiftEnd = firstShift ? absenceClock(firstShift.end_time) : "";

  useEffect(() => {
    setTouched(false);
    setStart("");
    setEnd("");
  }, [resetKey]);
  useEffect(() => {
    if (!active || touched) return;
    if (savedStart && savedEnd) { setStart(savedStart); setEnd(savedEnd); return; }
    if (!shifts.isSuccess) return;
    setStart(shiftStart);
    setEnd(shiftEnd);
  }, [active, touched, resetKey, savedStart, savedEnd, shifts.isSuccess, shiftStart, shiftEnd]);

  const singleDay = !to || to === from;
  const timesOk = absenceTimesValid(start, end);
  const wholeShift = Boolean(firstShift) && start === shiftStart && end === shiftEnd;
  const partNeedsTimes = singleDay && !ongoing && extentPct < 100 && wholeShift;
  const hours = singleDay ? absenceHoursFromTimes(start, end, firstShift, extentPct) : null;
  // Klockslag som inte rör passet alls skulle ge 0 h men räknas som hela passet i löneunderlaget.
  const outsideShift = singleDay && timesOk && Boolean(firstShift) && hours === null;
  const ready = !employeeId || !from || shifts.isSuccess || Boolean(savedStart && savedEnd);
  const error = !ready || !employeeId || !from ? null
    : !timesOk ? (firstShift ? "Fyll i både starttid och sluttid." : "Inget pass den dagen. Fyll i när frånvaron började och slutade.")
    : partNeedsTimes ? "Del av dag: ange de klockslag frånvaron faktiskt gällde."
    : outsideShift ? `Tiderna ligger utanför passet ${absenceTimeText(firstShift?.start_time, firstShift?.end_time)}. Ange tid inom passet.`
    : null;
  const hint = firstShift
    ? `Förifyllt från passet ${absenceTimeText(firstShift.start_time, firstShift.end_time)}. Ändra vid del av dag.${singleDay ? "" : " Dagar med pass får passets tider."}`
    : singleDay ? null : "Tiderna gäller dagar utan pass. Dagar med pass får passets tider.";

  return {
    start,
    end,
    setStart: (value: string) => { setTouched(true); setStart(value); },
    setEnd: (value: string) => { setTouched(true); setEnd(value); },
    valid: ready && timesOk && !partNeedsTimes && !outsideShift,
    error,
    hint,
    firstShift,
    timeText: timesOk ? absenceTimeText(start, end) : null,
    /** Timmar för en enda dag enligt angivna tider och dagens pass, null utan pass. */
    hours,
  };
}
