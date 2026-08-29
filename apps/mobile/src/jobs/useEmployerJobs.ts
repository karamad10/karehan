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
  /**
   * Duplicate Vacancy (spec Section 2). Copies the listing's fields and its
   * skills into a new **draft** so the copy is never accidentally published,
   * and prefixes the title so the two are distinguishable in the list.
   */
  async function duplicateJob(id: string) {
    if (!uid) throw new Error("You must be signed in to duplicate a job.");
    const { data: source, error } = await supabase.from("jobs").select("*").eq("id", id).single();
    if (error) throw error;

    const {
      id: _id, created_at: _c, updated_at: _u, embedding: _e, embedding_updated_at: _eu,
      is_test_data: _t, test_data_expires_at: _te, test_data_label: _tl,
      hidden_by_admin: _h, moderation_reason: _m, ...fields
    } = source as Record<string, unknown>;

    const { data: copy, error: insertError } = await supabase
      .from("jobs")
      .insert({
        ...fields,
        employer_id: uid,
        title: `${(fields as { title: string }).title} (copy)`,
        status: "draft",
        is_featured: false,
      } as never)
      .select("id")
      .single();
    if (insertError) throw insertError;

    const { data: skills } = await supabase.from("job_skills").select("skill_id").eq("job_id", id);
    if (skills?.length) {
      const { error: skillsError } = await supabase
        .from("job_skills")
        .insert(skills.map((s) => ({ job_id: copy.id, skill_id: s.skill_id })));
      if (skillsError) throw skillsError;
    }
    invalidate();
    return copy.id as string;
  }

  async function setStatus(id: string, status: "draft" | "active" | "paused" | "closed") {
    const { error } = await supabase.from("jobs").update({ status }).eq("id", id);
    if (error) throw error;
    invalidate();
  }
  return { uid, ...query, invalidate, createJob, updateJob, duplicateJob, setStatus };
}
