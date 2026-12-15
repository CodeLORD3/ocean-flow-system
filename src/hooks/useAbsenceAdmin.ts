import { useQuery } from "@tanstack/react-query";
import { readAbsenceRows, readCompBalances } from "@/hooks/absenceRead";

/**
 * Adminöversikt över all frånvaro för ett år. Inget personfilter i frågan:
 * databasens befintliga läsregler avgör vilka personer som kommer tillbaka,
 * så ingen får se mer här än de redan har rätt till.
 */
export function useAbsenceAdminYear(year: number, enabled: boolean) {
  return useQuery({
    queryKey: ["absence", "admin-overview", year],
    enabled,
    queryFn: async () => {
      const [absence, comp] = await Promise.all([
        readAbsenceRows(null, `${year}-01-01`, `${year}-12-31`),
        readCompBalances(null),
      ]);
      return { absence, comp };
    },
  });
}
