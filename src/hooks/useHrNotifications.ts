import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStaffAuth } from "@/contexts/StaffAuthContext";
import { useMyEmployeeIds } from "@/hooks/useOwnPublishedShifts";
import { toast } from "sonner";

export interface HrNotification {
  id: string;
  template_key: string;
  category: string;
  body: string | null;
  payload: Record<string, unknown>;
  created_at: string;
  read_at: string | null;
  status: string;
}

export function useHrNotifications() {
  const client = useQueryClient();
  const { user } = useStaffAuth();
  const employeeIds = useMyEmployeeIds();
  const ids = [...(employeeIds.data ?? [])].sort();
  const key = ["hr-notifications", user?.id, ids.join(",")];
  const ownFilter = user
    ? [`user_id.eq.${user.id}`, ...(ids.length ? [`and(user_id.is.null,employee_id.in.(${ids.join(",")}))`] : [])].join(",")
    : null;
  const query = useQuery({
    queryKey: key,
    enabled: Boolean(user) && employeeIds.isSuccess,
    queryFn: async () => {
      if (!ownFilter) return [];
      const { data, error } = await supabase
        .from("hr_notifications")
        .select("id, template_key, category, body, payload, created_at, read_at, status")
        .eq("channel", "in_app")
        .or(ownFilter)
        .order("created_at", { ascending: false })
        .limit(80);
      if (error) throw error;
      return (data ?? []) as HrNotification[];
    },
    staleTime: 60_000,
    refetchInterval: 90_000,
    refetchIntervalInBackground: false,
  });

  const markRead = useMutation({
    mutationFn: async (ids: string[]) => {
      if (!ids.length) return;
      if (!ownFilter || !employeeIds.isSuccess) throw new Error("Notisernas mottagare kunde inte kontrolleras.");
      const requestedIds = [...new Set(ids)];
      const { data, error } = await supabase
        .from("hr_notifications")
        .update({ read_at: new Date().toISOString() })
        .in("id", requestedIds)
        .eq("channel", "in_app")
        .or(ownFilter)
        .select("id");
      if (error) throw error;
      const updatedIds = new Set((data ?? []).map(item => item.id));
      if (requestedIds.some(id => !updatedIds.has(id))) throw new Error("Alla notiser kunde inte markeras som lästa.");
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
    onError: () => {
      toast.error("Kunde inte markera HR-notiser som lästa. Försök igen.");
      void client.invalidateQueries({ queryKey: key });
    },
  });

  const unread = (query.data ?? []).filter((item) => !item.read_at);
  return { ...query, notifications: query.data ?? [], unread, markRead };
}
