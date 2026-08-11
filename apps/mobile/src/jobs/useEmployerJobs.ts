import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import type { PostJobInput } from "@talentsouq/shared";

export function useEmployerJobs() {
  const { userId } = useAuth();
  const uid = userId ?? undefined;
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["employer-jobs", uid], enabled: !!uid,
    queryFn: async () => {
      const { data } = await supabase.from("jobs").select("*").eq("employer_id", uid!).order("created_at", { ascending: false });
      return data ?? [];
    },
  });
  const invalidate = () => qc.invalidateQueries({ queryKey: ["employer-jobs", uid] });
  // The schema tolerates "" on optional text fields; store null instead so
  // filters (ilike) and displays never see empty strings.
  const normalizeJob = (input: PostJobInput) => ({
    ...input,
    apply_url: input.apply_url || null,
    nationality_requirement: input.nationality_requirement || null,
    designation: input.designation || null,
    title_ar: input.title_ar || null,
    description_ar: input.description_ar || null,
  });
  async function createJob(input: PostJobInput, skillIds: string[], isFeatured = false) {
    if (!uid) throw new Error("You must be signed in to post a job.");
    const { data, error } = await supabase.from("jobs").insert({ ...normalizeJob(input), employer_id: uid, is_featured: isFeatured }).select("id").single();
    if (error) throw error;
    if (skillIds.length) {
      const { error: skillsError } = await supabase.from("job_skills").insert(skillIds.map((skill_id) => ({ job_id: data.id, skill_id })));
      if (skillsError) throw skillsError;
    }
    invalidate(); return data.id as string;
  }
  async function updateJob(id: string, input: PostJobInput, skillIds: string[], isFeatured = false) {
    const { error } = await supabase.from("jobs").update({ ...normalizeJob(input), is_featured: isFeatured }).eq("id", id);
    if (error) throw error;
    const { error: deleteError } = await supabase.from("job_skills").delete().eq("job_id", id);
    if (deleteError) throw deleteError;
    if (skillIds.length) {
      const { error: skillsError } = await supabase.from("job_skills").insert(skillIds.map((skill_id) => ({ job_id: id, skill_id })));
      if (skillsError) throw skillsError;
    }
    invalidate();
  }
  async function setStatus(id: string, status: "active" | "paused" | "closed") {
    const { error } = await supabase.from("jobs").update({ status }).eq("id", id);
    if (error) throw error;
    invalidate();
  }
  return { uid, ...query, invalidate, createJob, updateJob, setStatus };
}
