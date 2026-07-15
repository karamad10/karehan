import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";

/** Platform feature settings toggled from the admin dashboard (app_settings
 * table). Cached for the session; features default to OFF until loaded so
 * anything admin-gated stays hidden rather than flashing on. */
export function useAppSettings() {
  return useQuery({
    queryKey: ["app-settings"],
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<Record<string, unknown>> => {
      const { data, error } = await supabase.from("app_settings").select("key, value");
      if (error) throw error;
      return Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
    },
  });
}

/** Whether employers may set — and seekers may filter by — a gender preference
 * on jobs. Hidden by default; an admin can enable it from the dashboard. */
export function useGenderPreferenceEnabled(): boolean {
  const settings = useAppSettings();
  return settings.data?.["gender_preference_enabled"] === true;
}
