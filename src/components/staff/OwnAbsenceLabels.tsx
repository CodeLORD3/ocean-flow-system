import { StatusLabel } from "@/components/industry";
import { ownAbsenceText, type OwnAbsenceMark } from "@/lib/ownAbsence";

/** Den egna frånvarons anledning och status. Används bara i personens eget schema. */
export function OwnAbsenceLabels({ marks }: { marks: OwnAbsenceMark[] }) {
  if (!marks.length) return null;
  return <ul className="flex min-w-0 flex-col gap-1" aria-label="Din frånvaro">
    {marks.map((mark) => <li key={mark.key} className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      <StatusLabel tone={mark.isSick ? "alert" : "neutral"}>{ownAbsenceText(mark)}</StatusLabel>
      <StatusLabel tone={mark.tone}>{mark.statusLabel}</StatusLabel>
    </li>)}
  </ul>;
}
