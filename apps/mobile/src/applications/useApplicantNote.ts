import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";

/**
 * One private, employer-only note per application. Backed by the
 * `application_notes` table (see migration 20260616093000_applicant_notes.sql),
 * scoped by RLS to the employer who owns the job.
 */
export function useApplicantNote(applicationId?: string) {
  const { userId } = useAuth();
  const qc = useQueryClient();
  const key = ["applicant-note", applicationId] as const;

  const query = useQuery({
    queryKey: key,
    enabled: !!applicationId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("application_notes")
        .select("body")
        .eq("application_id", applicationId!)
        .maybeSingle();
      if (error) throw error;
      return data?.body ?? "";
    },
  });

  const save = useMutation({
    mutationFn: async (body: string) => {
      if (!applicationId || !userId) return;
      const trimmed = body.trim();
      if (!trimmed) {
        const { error } = await supabase.from("application_notes").delete().eq("application_id", applicationId);
        if (error) throw error;
        return;
      }
      const { error } = await supabase
        .from("application_notes")
        .upsert(
          { application_id: applicationId, employer_id: userId, body: trimmed, updated_at: new Date().toISOString() },
          { onConflict: "application_id" },
        );
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });

  return { note: query.data ?? "", isLoading: query.isLoading, save: save.mutateAsync, isSaving: save.isPending };
}
