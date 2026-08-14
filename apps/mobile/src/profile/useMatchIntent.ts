import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import { qk } from "../lib/queryKeys";
import type { MatchAudience, MatchIntent } from "@talentsouq/shared";

// Read/write the AI-matching "intent" for the signed-in user. Parsing (Claude +
// Voyage) happens in the ai-parse-intent Edge Function; the toggle is a plain
// column write. Seeker and employer share this — only the table differs.
export function useMatchIntent(audience: MatchAudience) {
  const { userId } = useAuth();
  const uid = userId ?? undefined;
  const qc = useQueryClient();
  const table = audience === "seeker" ? "job_seeker_profiles" : "employer_profiles";
  const key = qk.matchIntent(audience, uid);

  const query = useQuery({
    queryKey: key,
    enabled: !!uid,
    queryFn: async () => {
      const { data } = await supabase
        .from(table)
        .select("intent_text, intent_parsed, ai_match_enabled, intent_parsed_at")
        .eq("profile_id", uid!)
        .single();
      return {
        intentText: (data?.intent_text as string | null) ?? "",
        parsed: (data?.intent_parsed as MatchIntent | null) ?? null,
        enabled: (data?.ai_match_enabled as boolean | null) ?? false,
        parsedAt: (data?.intent_parsed_at as string | null) ?? null,
      };
    },
  });

  // Send the free text to the Edge Function; it parses + embeds + persists.
  const save = useMutation({
    mutationFn: async (intentText: string) => {
      const { data, error } = await supabase.functions.invoke("ai-parse-intent", {
        body: { audience, intentText },
      });
      if (error) throw error;
      return data as { parsed?: MatchIntent; cleared?: boolean };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });

  const setEnabled = useMutation({
    mutationFn: async (enabled: boolean) => {
      const { error } = await supabase.from(table).update({ ai_match_enabled: enabled }).eq("profile_id", uid!);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });

  return { ...query, save, setEnabled };
}
