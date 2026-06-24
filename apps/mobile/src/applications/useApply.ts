import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
export function useApply() {
  const { userId } = useAuth(); const uid = userId ?? undefined;
  const qc = useQueryClient();
  async function apply(jobId: string, coverLetter: string) {
    if (!uid) return { error: "Not signed in" };
    const { error } = await supabase.from("applications").insert({ job_id: jobId, seeker_id: uid, cover_letter: coverLetter || null });
    if (error) return { error: error.message };
    qc.invalidateQueries({ queryKey: ["application-for-job", uid, jobId] });
    qc.invalidateQueries({ queryKey: ["my-applications", uid] });
    return {};
  }
  // Records that the seeker applied off-platform (so it shows under "External").
  // The caller opens the URL; a repeat tap (unique violation) is not an error.
  async function applyExternal(jobId: string) {
    if (!uid) return { error: "Not signed in" };
    const { error } = await supabase.from("applications").insert({ job_id: jobId, seeker_id: uid, is_external: true });
    if (error && (error as { code?: string }).code !== "23505") return { error: error.message };
    qc.invalidateQueries({ queryKey: ["application-for-job", uid, jobId] });
    qc.invalidateQueries({ queryKey: ["my-applications", uid] });
    return {};
  }
  return { apply, applyExternal };
}
