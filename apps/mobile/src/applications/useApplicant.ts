import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import type { ApplicationStatus } from "@talentsouq/shared";

export function useApplicant(applicationId?: string) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["applicant", applicationId], enabled: !!applicationId,
    queryFn: async () => {
      const { data: app } = await supabase.from("applications").select("id, status, cover_letter, seeker_id, job_id").eq("id", applicationId!).single();
      let cvUrl: string | undefined;
      if (app?.seeker_id) {
        const { data: signed } = await supabase.storage.from("cvs").createSignedUrl(`${app.seeker_id}/cv.pdf`, 120);
        cvUrl = signed?.signedUrl;
      }
      return { app, cvUrl };
    },
  });
  async function setStatus(status: ApplicationStatus) {
    if (!applicationId) return;
    await supabase.from("applications").update({ status }).eq("id", applicationId);
    qc.invalidateQueries({ queryKey: ["applicant", applicationId] });
    qc.invalidateQueries({ queryKey: ["job-applicants"] });
    qc.invalidateQueries({ queryKey: ["jobs-with-counts"] });
  }
  return { ...query, setStatus };
}
