import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import { qk } from "../lib/queryKeys";
import { answersToIntentText, type MatchAudience, type MatchIntent, type MatchAnswers } from "@talentsouq/shared";

// Read/write the AI-matching "intent" for the signed-in user. The user answers a
// guided questionnaire; we assemble it into a description that the ai-parse-intent
// Edge Function parses (Claude) + embeds (Voyage) + persists. The raw answers are
// stored too, so the form re-populates and the CV helper can reuse them.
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
      // An employer's intent is private to the company, so it comes through the
      // members-only RPC; a seeker reads their own row.
      const { data } =
        audience === "employer"
          ? ((await supabase.rpc("employer_private_profile", { p_org: uid! })) as { data: Record<string, unknown> | null })
          : await supabase
              .from(table)
              .select("intent_parsed, intent_answers, ai_match_enabled, last_manual_match_at")
              .eq("profile_id", uid!)
              .single();
      return {
        answers: (data?.intent_answers as MatchAnswers | null) ?? null,
        parsed: (data?.intent_parsed as MatchIntent | null) ?? null,
        enabled: (data?.ai_match_enabled as boolean | null) ?? false,
        lastManualMatchAt: (data?.last_manual_match_at as string | null) ?? null,
      };
    },
  });

  // Assemble the questionnaire into a description and send both to the function.
  const save = useMutation({
    mutationFn: async (answers: MatchAnswers) => {
      const intentText = answersToIntentText(answers, audience);
      const { data, error } = await supabase.functions.invoke("ai-parse-intent", {
        body: { audience, intentText, answers },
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
