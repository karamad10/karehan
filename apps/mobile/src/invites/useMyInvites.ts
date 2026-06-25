import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";

export type MyInvite = {
  id: string;
  jobId: string;
  status: "sent" | "accepted" | "declined";
  message: string | null;
  createdAt: string;
  jobTitle: string | null;
  company: string | null;
  logoUrl: string | null;
};

// Seeker side: invites addressed to me, with accept/decline.
export function useMyInvites() {
  const { userId } = useAuth();
  const uid = userId ?? undefined;
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["my-invites", uid],
    enabled: !!uid,
    queryFn: async (): Promise<MyInvite[]> => {
      const { data, error } = await supabase
        .from("job_invites")
        .select("id, job_id, status, message, created_at, jobs(title, employer_profiles(company_name, logo_url))")
        .eq("seeker_id", uid!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((i: any) => ({
        id: i.id,
        jobId: i.job_id,
        status: i.status,
        message: i.message,
        createdAt: i.created_at,
        jobTitle: i.jobs?.title ?? null,
        company: i.jobs?.employer_profiles?.company_name ?? null,
        logoUrl: i.jobs?.employer_profiles?.logo_url ?? null,
      }));
    },
  });

  async function respond(id: string, status: "accepted" | "declined") {
    const { error } = await supabase.from("job_invites").update({ status }).eq("id", id);
    if (error) throw error;
    qc.invalidateQueries({ queryKey: ["my-invites", uid] });
  }

  const pendingCount = (query.data ?? []).filter((i) => i.status === "sent").length;

  return { ...query, respond, pendingCount };
}
