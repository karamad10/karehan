import { useCallback, useEffect } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";

export type JobMatchFrequency = "daily" | "weekly";
export type EmailPrefs = { on: boolean; frequency: JobMatchFrequency };

/** No row yet means the defaults: on, daily (the server treats it the same way). */
const DEFAULTS: EmailPrefs = { on: true, frequency: "daily" };

/**
 * Job match emails (v3). Read straight from email_preferences (own row only,
 * by RLS); written through set_my_email_prefs, the only write path a signed-in
 * user has, so the unsubscribe token can never be read or changed from here.
 */
export function useEmailPreferences() {
  const { userId } = useAuth();
  const qc = useQueryClient();
  const key = ["email-prefs", userId ?? undefined] as const;

  const query = useQuery({
    queryKey: key,
    enabled: !!userId,
    refetchOnMount: "always",
    queryFn: async (): Promise<EmailPrefs> => {
      const { data, error } = await supabase
        .from("email_preferences")
        .select("job_match_email, job_match_frequency")
        .eq("user_id", userId!)
        .maybeSingle();
      if (error) throw error;
      if (!data) return DEFAULTS;
      return { on: data.job_match_email, frequency: data.job_match_frequency === "weekly" ? "weekly" : "daily" };
    },
  });

  // These change outside the app too (the email's unsubscribe page), and a
  // tab screen stays mounted, so re-read whenever the screen comes into view
  // and whenever the app comes back from the browser.
  const { refetch } = query;
  useFocusEffect(
    useCallback(() => {
      if (userId) refetch();
    }, [userId, refetch]),
  );
  useEffect(() => {
    if (!userId) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refetch();
    });
    return () => sub.remove();
  }, [userId, refetch]);

  async function set(patch: Partial<EmailPrefs>) {
    const next = { ...(query.data ?? DEFAULTS), ...patch };
    qc.setQueryData(key, next);
    const { error } = await supabase.rpc("set_my_email_prefs", { p_on: next.on, p_frequency: next.frequency });
    if (error) qc.invalidateQueries({ queryKey: key });
  }

  return { ...query, set };
}
