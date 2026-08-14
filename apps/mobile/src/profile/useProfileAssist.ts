import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import { qk } from "../lib/queryKeys";

export type CvDraft = { summary: string; highlights: string[] };

// AI profile-building helpers: draft CV content, rewrite the bio, and save an
// accepted bio back to the profile.
export function useProfileAssist() {
  const { userId } = useAuth();
  const uid = userId ?? undefined;
  const qc = useQueryClient();

  const draftCv = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("ai-profile-assist", { body: { action: "cv" } });
      if (error) throw error;
      return data as CvDraft;
    },
  });

  const improveBio = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("ai-profile-assist", { body: { action: "bio" } });
      if (error) throw error;
      return (data as { bio: string }).bio;
    },
  });

  const saveBio = useMutation({
    mutationFn: async (bio: string) => {
      const { error } = await supabase.from("job_seeker_profiles").update({ bio }).eq("profile_id", uid!);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.seekerProfile(uid) }),
  });

  return { draftCv, improveBio, saveBio };
}
