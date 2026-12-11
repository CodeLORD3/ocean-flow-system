import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { temperatureText } from "@/lib/haccpTemperature";

export function TemperatureConfirmation({ pending, busy, onCorrect, onConfirm }: {
  pending: { value: number; limitMax: number } | null; busy?: boolean;
  onCorrect: () => void; onConfirm: () => void;
}) {
  return <AlertDialog open={pending !== null} onOpenChange={open => { if (!open && !busy) onCorrect(); }}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Kontrollera temperaturen</AlertDialogTitle>
        <AlertDialogDescription>{pending && `Du har angett ${temperatureText(pending.value)} °C. Gränsen är ${temperatureText(pending.limitMax)} °C. Stämmer värdet?`}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={busy} onClick={onCorrect} className="min-h-11">Rätta</AlertDialogCancel>
        <Button className="min-h-11 whitespace-normal" disabled={busy} onClick={onConfirm}>Ja, spara som avvikelse</Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}