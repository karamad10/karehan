import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
export type ApplySource = "email" | null;

export function useApply() {
  const { userId } = useAuth(); const uid = userId ?? undefined;
  const qc = useQueryClient();
  /** `source` is "email" when the job was opened from a job match email. */
  async function apply(jobId: string, coverLetter: string, source: ApplySource = null) {
    if (!uid) return { error: "Not signed in" };
    const { error } = await supabase.from("applications").insert({ job_id: jobId, seeker_id: uid, cover_letter: coverLetter || null, source });
    if (error) return { error: error.message };
    qc.invalidateQueries({ queryKey: ["application-for-job", uid, jobId] });
    qc.invalidateQueries({ queryKey: ["my-applications", uid] });
    return {};
  }
  // Records that the seeker applied off-platform (so it shows under "External").
  // The caller opens the URL; a repeat tap (unique violation) is not an error.
  async function applyExternal(jobId: string, source: ApplySource = null) {
    if (!uid) return { error: "Not signed in" };
    const { error } = await supabase.from("applications").insert({ job_id: jobId, seeker_id: uid, is_external: true, source });
    if (error && (error as { code?: string }).code !== "23505") return { error: error.message };
    qc.invalidateQueries({ queryKey: ["application-for-job", uid, jobId] });
    qc.invalidateQueries({ queryKey: ["my-applications", uid] });
    return {};
  }
  return { apply, applyExternal };
}
