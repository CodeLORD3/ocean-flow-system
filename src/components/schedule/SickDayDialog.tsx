/**
 * "Sjukanmäl dag": adminnivå sjukanmäler en person för EN dag, utan
 * friskanmälan. Reglerna (behörighet, samma sjukperiod för dagar i följd,
 * karens) avgörs i databasen av admin_register_sick_day. Pass, attest och
 * lön rörs inte.
 */
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, ChevronsUpDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Label } from "@/components/ui/label";
import { IndustryButton, IndustryInput, IndustryRow, StatusLabel } from "@/components/industry";
import { useEmployees } from "@/hooks/useEmployees";
import { absenceKeys, useAbsenceTypes, useAdminRegisterSickDay, useAdminUndoSickDay } from "@/hooks/useAbsence";
import { dateKey } from "@/lib/schedule";
import {
  sickDayConfirmation,
  sickDayDateText,
  sickDayExisting,
  sickDayHoursText,
  sickDayPeriodPreview,
  sickDayPeriodText,
  sickDayScheduledHours,
  type SickDayPeriod,
  type SickDayRequest,
  type SickDayShift,
} from "@/lib/sickDay";

export function SickDayDialog({
  open,
  onOpenChange,
  employeeId,
  date,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId?: string | null;
  date?: string | null;
}) {
  const { data: employees = [] } = useEmployees(false);
  const { data: types = [] } = useAbsenceTypes();
  const register = useAdminRegisterSickDay();
  const undo = useAdminUndoSickDay();

  const [personId, setPersonId] = useState("");
  const [day, setDay] = useState("");
  const [note, setNote] = useState("");
  const [pickOpen, setPickOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPersonId(employeeId ?? "");
    setDay(date ?? dateKey(new Date()));
    setNote("");
  }, [open, employeeId, date]);

  const sickTypeIds = useMemo(() => new Set(types.filter((t) => t.is_sick).map((t) => t.id)), [types]);
  const person = employees.find((e) => e.id === personId);
  const personName = person ? `${person.first_name} ${person.last_name}` : "";

  const basis = useQuery({
    queryKey: [...absenceKeys.all, "sick-day", personId, day],
    enabled: open && Boolean(personId && day),
    queryFn: async () => {
      const [shifts, periods, requests] = await Promise.all([
        supabase
          .from("shifts")
          .select("start_time, end_time, break_minutes")
          .eq("employee_id", personId)
          .eq("date", day)
          .eq("status", "published")
          .order("start_time"),
        supabase
          .from("sick_periods")
          .select("first_day, last_day")
          .eq("employee_id", personId)
          .order("first_day", { ascending: false })
          .limit(50),
        supabase
          .from("absence_requests")
          .select("id, employee_id, absence_type_id, start_date, end_date, status")
          .eq("employee_id", personId)
          .in("status", ["approved", "auto_approved"])
          .lte("start_date", day)
          .or(`end_date.gte.${day},end_date.is.null`)
          .order("start_date"),
      ]);
      const error = shifts.error ?? periods.error ?? requests.error;
      if (error) throw error;
      return {
        shifts: (shifts.data ?? []) as SickDayShift[],
        periods: (periods.data ?? []) as SickDayPeriod[],
        requests: (requests.data ?? []) as SickDayRequest[],
      };
    },
  });

  const existing = basis.data ? sickDayExisting(basis.data.requests, sickTypeIds, personId, day) : null;
  const preview = basis.data ? sickDayPeriodPreview(basis.data.periods, day) : null;
  const hours = basis.data ? sickDayScheduledHours(basis.data.shifts) : null;
  const busy = register.isPending || undo.isPending;
  const blocked = Boolean(existing) || preview?.kind === "open";
  const canSave = Boolean(personId && day) && basis.isSuccess && !blocked && !busy;

  const undoDay = async (id: string, undoneDay: string) => {
    try {
      await undo.mutateAsync({ id });
      toast.success(`Sjukdagen ${sickDayDateText(undoneDay)} är borttagen`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte ångra sjukdagen");
    }
  };

  const save = async () => {
    if (!canSave) return;
    try {
      const result = await register.mutateAsync({ employeeId: personId, day, note: note.trim() || undefined });
      const id = String(result.id);
      toast.success(`${personName}: ${sickDayConfirmation(day, result.hours as number | null)}`, {
        duration: 10_000,
        action: { label: "Ångra", onClick: () => void undoDay(id, day) },
      });
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte spara sjukdagen");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="ind max-w-md dialog-mobile-full">
        <DialogHeader>
          <DialogTitle className="ind-h2">Sjukanmäl dag</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="ind-muted text-sm">Gäller bara den valda dagen. Ingen friskanmälan behövs.</p>
          <div className="space-y-1">
            <Label>Person</Label>
            <Popover open={pickOpen} onOpenChange={setPickOpen}>
              <PopoverTrigger asChild>
                <button type="button" className="ind-btn ind-btn--secondary h-11 w-full justify-between">
                  <span className="truncate">{personName || "Välj person"}</span>
                  <ChevronsUpDown className="h-4 w-4 shrink-0" />
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                <Command>
                  <CommandInput placeholder="Sök anställd…" />
                  <CommandList>
                    <CommandEmpty>Ingen träff.</CommandEmpty>
                    <CommandGroup>
                      {employees.map((e) => (
                        <CommandItem
                          key={e.id}
                          value={`${e.first_name} ${e.last_name}`}
                          onSelect={() => {
                            setPersonId(e.id);
                            setPickOpen(false);
                          }}
                        >
                          {e.id === personId && <Check className="mr-2 h-4 w-4" />}
                          {e.first_name} {e.last_name}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
          <div className="space-y-1">
            <Label htmlFor="sick-day-date">Datum</Label>
            <IndustryInput id="sick-day-date" type="date" className="h-11" value={day} onChange={(e) => setDay(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="sick-day-note">Anteckning (valfri)</Label>
            <IndustryInput id="sick-day-note" className="h-11" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
          </div>

          {basis.isError && (
            <IndustryRow edge="alert" className="block">
              <p className="text-sm">Kunde inte läsa schema och sjukperioder. Försök igen.</p>
            </IndustryRow>
          )}
          {existing && (
            <IndustryRow edge="accent" className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 space-y-1">
                <StatusLabel tone="progress">Sjuk</StatusLabel>
                <p className="text-sm">
                  {existing.undoable
                    ? `Redan sjukanmäld ${sickDayDateText(day)}.`
                    : "Dagen ingår i en längre eller pågående sjukfrånvaro. Den ändras under Registrera frånvaro."}
                </p>
              </div>
              {existing.undoable && (
                <IndustryButton className="h-11" disabled={busy} onClick={() => void undoDay(existing.request.id, day)}>
                  Ångra sjukdagen
                </IndustryButton>
              )}
            </IndustryRow>
          )}
          {!existing && preview && basis.data && (
            <IndustryRow edge={preview.kind === "open" ? "alert" : "neutral"} className="block space-y-1">
              <p className="ind-strong text-sm">{sickDayConfirmation(day, hours)}</p>
              <p className="ind-muted text-sm">{sickDayPeriodText(preview)}</p>
            </IndustryRow>
          )}
        </div>
        <DialogFooter className="flex-wrap gap-2">
          <IndustryButton variant="ghost" onClick={() => onOpenChange(false)}>
            {existing ? "Stäng" : "Avbryt"}
          </IndustryButton>
          <IndustryButton variant="primary" disabled={!canSave} onClick={save}>
            Spara
          </IndustryButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
