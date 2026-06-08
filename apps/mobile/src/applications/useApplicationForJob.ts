import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
export function useApplicationForJob(jobId?: string) {
  const { userId } = useAuth(); const uid = userId ?? undefined;
  return useQuery({
    queryKey: ["application-for-job", uid, jobId], enabled: !!uid && !!jobId,
    queryFn: async () => {
      const { data } = await supabase.from("applications").select("id, status").eq("seeker_id", uid!).eq("job_id", jobId!).maybeSingle();
      return data;
    },
  });
}
