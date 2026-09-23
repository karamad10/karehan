import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useOrganization } from "../employer/useOrganization";

// Employer side: send an invite and know which seekers were already invited.
export function useInvites() {
  // Invites are sent by the organization — `job_invites.employer_id` has to be
  // the org for the "employer sends invites" policy to pass, and a colleague
  // filtering by their own id saw none of the invites their team had sent.
  const { organizationId } = useOrganization();
  const uid = organizationId ?? undefined;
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
    if (!uid) return { error: "You must belong to a company to invite a candidate." };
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
