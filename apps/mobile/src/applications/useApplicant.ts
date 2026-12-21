import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import type { ApplicationStatus } from "@talentsouq/shared";

export function useApplicant(applicationId?: string) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["applicant", applicationId], enabled: !!applicationId,
    queryFn: async () => {
      const { data: app } = await supabase.from("applications").select("id, status, cover_letter, seeker_id, job_id").eq("id", applicationId!).single();
      // The CV's path comes from the profile, never from a guessed filename:
      // a CV may be a .doc or .docx, and plenty of applicants have none at all.
      // Applicant CVs are deliberately free — only CVs opened out of candidate
      // *search* are metered.
      let cvUrl: string | undefined;
      let cvMissing = false;
      if (app?.seeker_id) {
        // Contact details and the CV path of applicants come only through
        // this RPC; direct reads of those columns are being switched off.
        const { data: contacts } = await supabase.rpc("applicant_contacts", { p_seekers: [app.seeker_id] });
        const path = contacts?.[0]?.cv_url ?? null;
        if (path) {
          const { data: signed } = await supabase.storage.from("cvs").createSignedUrl(path, 120);
          cvUrl = signed?.signedUrl;
          cvMissing = !cvUrl;
        } else {
          cvMissing = true;
        }
      }
      return { app, cvUrl, cvMissing };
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
