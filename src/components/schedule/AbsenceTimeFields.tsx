import { Label } from "@/components/ui/label";
import { IndustryInput } from "@/components/industry";

/** Starttid och sluttid för frånvaro. Används i alla registreringar så att klockslag alltid följer med. */
export function AbsenceTimeFields({
  idPrefix, start, end, onStart, onEnd, hint, error,
}: {
  idPrefix: string;
  start: string;
  end: string;
  onStart: (value: string) => void;
  onEnd: (value: string) => void;
  hint?: string | null;
  error?: string | null;
}) {
  return (
    <div className="min-w-0 space-y-1">
      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0 space-y-1">
          <Label htmlFor={`${idPrefix}-start`}>Från kl.</Label>
          <IndustryInput id={`${idPrefix}-start`} type="time" className="h-11" value={start} aria-invalid={Boolean(error)} onChange={(e) => onStart(e.target.value)} />
        </div>
        <div className="min-w-0 space-y-1">
          <Label htmlFor={`${idPrefix}-end`}>Till kl.</Label>
          <IndustryInput id={`${idPrefix}-end`} type="time" className="h-11" value={end} aria-invalid={Boolean(error)} onChange={(e) => onEnd(e.target.value)} />
        </div>
      </div>
      {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : hint ? <p className="ind-muted text-xs">{hint}</p> : null}
    </div>
  );
}
