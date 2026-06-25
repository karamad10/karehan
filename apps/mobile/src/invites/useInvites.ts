import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";

// Employer side: send an invite and know which seekers were already invited.
export function useInvites() {
  const { userId } = useAuth();
  const uid = userId ?? undefined;
  const qc = useQueryClient();

  const sent = useQuery({
    queryKey: ["sent-invites", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("job_invites")
        .select("id, job_id, seeker_id, status")
        .eq("employer_id", uid!);
      if (error) throw error;
      return data ?? [];
    },
  });

  async function sendInvite(jobId: string, seekerId: string, message: string) {
    if (!uid) return { error: "Not signed in" };
    const { error } = await supabase
      .from("job_invites")
      .insert({ job_id: jobId, employer_id: uid, seeker_id: seekerId, message: message || null });
    if (error) {
      if ((error as { code?: string }).code === "23505") return { error: "already-invited" };
      return { error: error.message };
    }
    qc.invalidateQueries({ queryKey: ["sent-invites", uid] });
    return {};
  }

  return { sent, sendInvite };
}
