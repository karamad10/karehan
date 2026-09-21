import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AiFeature } from "@talentsouq/shared";
import { supabase } from "../lib/supabase";

/**
 * The AI drafts the organization already has for one applicant (or job).
 *
 * Generated drafts used to live in component state, so walking to the CV and
 * back destroyed a summary the employer had just paid a credit for — and a
 * colleague never saw it at all. They are rows now (`ai_assist_outputs`,
 * written by the edge function that charged the credit), which is also what
 * makes "Regenerate" a deliberate second purchase rather than the only way to
 * read your own brief.
 */
export function useAiDrafts(subjectId?: string) {
  const qc = useQueryClient();
  const queryKey = ["ai-drafts", subjectId] as const;

  const query = useQuery({
    queryKey,
    enabled: !!subjectId,
    // The row only changes when this screen writes one, so there is no reason
    // to refetch it on every focus.
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_assist_outputs")
        .select("feature, result, created_at")
        .eq("subject_id", subjectId!);
      if (error) throw error;
      const byFeature: Partial<Record<AiFeature, { result: unknown; createdAt: string }>> = {};
      for (const row of (data ?? []) as { feature: AiFeature; result: unknown; created_at: string }[]) {
        byFeature[row.feature] = { result: row.result, createdAt: row.created_at };
      }
      return byFeature;
    },
  });

  return {
    drafts: query.data ?? {},
    isLoading: query.isLoading,
    /** Call after a generation so the stored copy replaces the old one. */
    invalidate: () => qc.invalidateQueries({ queryKey: ["ai-drafts", subjectId] }),
  };
}
