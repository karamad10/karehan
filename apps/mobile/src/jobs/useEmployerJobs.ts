import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import type { PostJobInput } from "@karehan/shared";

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
  async function createJob(input: PostJobInput, skillIds: string[], isFeatured = false) {
    if (!uid) return;
    const { data, error } = await supabase.from("jobs").insert({ ...input, employer_id: uid, is_featured: isFeatured }).select("id").single();
    if (error) throw error;
    if (skillIds.length) await supabase.from("job_skills").insert(skillIds.map((skill_id) => ({ job_id: data.id, skill_id })));
    invalidate(); return data.id as string;
  }
  async function updateJob(id: string, input: PostJobInput, skillIds: string[], isFeatured = false) {
    const { title, category, employment_type, location_mode, location_text, salary_min, salary_max, salary_currency, salary_period, description, application_deadline } = input;
    await supabase.from("jobs").update({ title, category, employment_type, location_mode, location_text, salary_min, salary_max, salary_currency, salary_period, description, application_deadline, is_featured: isFeatured }).eq("id", id);
    await supabase.from("job_skills").delete().eq("job_id", id);
    if (skillIds.length) await supabase.from("job_skills").insert(skillIds.map((skill_id) => ({ job_id: id, skill_id })));
    invalidate();
  }
  async function setStatus(id: string, status: "active" | "paused" | "closed") {
    await supabase.from("jobs").update({ status }).eq("id", id); invalidate();
  }
  return { uid, ...query, invalidate, createJob, updateJob, setStatus };
}
