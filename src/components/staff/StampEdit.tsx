import { TimeFixButton } from "@/components/staff/TimeFix";
export { useCanEditStamps } from "@/hooks/useCanEditStamps";

/** Existing person/day links all open the same protected time editor. */
export function StampEditButton({ employeeId, employeeName, day }: { employeeId: string; employeeName: string; day: string }) {
  return <TimeFixButton label="Rätta" employeeId={employeeId} employeeName={employeeName} day={day} />;
}
