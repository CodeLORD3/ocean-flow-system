import { useId } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { explicitTemperatureSign, parseHaccpTemperature, temperatureMagnitude, temperatureText, type TemperatureSign } from "@/lib/haccpTemperature";

export function TemperatureField({ value, sign, onChange, onSignChange, limitMax, error, disabled, unit = "°C", label = "Temperatur", onEnter }: {
  value: string; sign: TemperatureSign; onChange: (value: string) => void;
  onSignChange: (sign: TemperatureSign) => void; limitMax?: number | null;
  error?: string; disabled?: boolean; unit?: string; label?: string; onEnter?: () => void;
}) {
  const id = useId();
  const parsed = parseHaccpTemperature(value, sign, limitMax);
  const resolvedSign = explicitTemperatureSign(value) ?? sign;
  return <div className="min-w-0 flex-1 space-y-1">
    <div className="flex min-w-0 gap-2">
      <Button type="button" variant="outline" className="h-11 w-14 shrink-0 gap-1 px-1" disabled={disabled}
        aria-label={resolvedSign === -1 ? "Tecken minus, byt till plus" : "Tecken plus, byt till minus"}
        onClick={() => { onChange(temperatureMagnitude(value)); onSignChange(resolvedSign === -1 ? 1 : -1); }}>
        {resolvedSign === -1 ? <Minus className="h-5 w-5" /> : <Plus className="h-5 w-5" />}<span className="text-xs">{resolvedSign === -1 ? "Minus" : "Plus"}</span>
      </Button>
      <Input aria-label={label} aria-invalid={!!error} aria-describedby={id} disabled={disabled}
        className="h-11 min-w-0 font-mono text-base tabular-nums" inputMode="decimal" value={value}
        onChange={e => { const raw = e.target.value; onChange(raw); const explicit = explicitTemperatureSign(raw); if (explicit !== undefined) onSignChange(explicit); }}
        onKeyDown={e => { if (e.key === "Enter" && onEnter) { e.preventDefault(); onEnter(); } }} />
    </div>
    <div id={id}>
      {parsed.ok && <p className="text-sm text-muted-foreground">Sparas som {parsed.sign === -1 ? "minus" : "plus"} {temperatureText(Math.abs(parsed.value))} {unit}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  </div>;
}