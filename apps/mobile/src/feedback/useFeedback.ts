import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";

// One feedback answer per (user, topic). `answered` reflects whether the user
// has already responded so the widget can hide itself.
export function useFeedback(topic: string) {
  const { userId } = useAuth();
  const uid = userId ?? undefined;
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["feedback", uid, topic],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("app_feedback")
        .select("helpful")
        .eq("user_id", uid!)
        .eq("topic", topic)
        .maybeSingle();
      if (error) throw error;
      return data; // null until answered
    },
  });

  async function submit(helpful: boolean) {
    if (!uid) return;
    const { error } = await supabase
      .from("app_feedback")
      .upsert({ user_id: uid, topic, helpful, updated_at: new Date().toISOString() });
    if (error) throw error;
    qc.invalidateQueries({ queryKey: ["feedback", uid, topic] });
  }

  return { answered: !!query.data, isLoading: query.isLoading, submit };
}
