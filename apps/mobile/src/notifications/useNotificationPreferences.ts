import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
const DEFAULTS = { push_enabled: true, app_status_updates: true, new_applicants: true, billing_alerts: true };
export function useNotificationPreferences() {
  const { userId } = useAuth(); const uid = userId ?? undefined;
  const qc = useQueryClient(); const key = ["notification-prefs", uid];
  const query = useQuery({
    queryKey: key, enabled: !!uid,
    queryFn: async () => {
      const { data } = await supabase.from("notification_preferences").select("*").eq("user_id", uid!).maybeSingle();
      if (data) return data;
      const { data: created, error } = await supabase.from("notification_preferences").upsert({ user_id: uid!, ...DEFAULTS }).select("*").single();
      if (error) throw error;
      return created;
    },
  });
  async function set(patch: Partial<typeof DEFAULTS>) {
    if (!uid) return;
    await supabase.from("notification_preferences").upsert({ user_id: uid, ...(query.data ?? DEFAULTS), ...patch, updated_at: new Date().toISOString() });
    qc.invalidateQueries({ queryKey: key });
  }
  return { ...query, set };
}
