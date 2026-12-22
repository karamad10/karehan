import { JOB_COLUMNS, formatJobTitle, formatLocation } from "@talentsouq/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import { useOrganization } from "../employer/useOrganization";
import type { PostJobInput } from "@talentsouq/shared";

/** Who the job is for: the organisation itself, or one of its clients (agencies). */
export type JobClient = { clientCompanyId: string | null; isConfidential: boolean };
const NO_CLIENT: JobClient = { clientCompanyId: null, isConfidential: false };
const clientFields = (c: JobClient) => ({
  client_company_id: c.clientCompanyId,
  // Only a client can be kept confidential (jobs_confidential_needs_client).
  is_confidential: !!c.clientCompanyId && c.isConfidential,
});

export function useEmployerJobs() {
  const { userId } = useAuth();
  // Jobs belong to the ORGANISATION, not the person who posted them. Filtering
  // by auth.uid() showed an invited colleague an empty list, and stamping it on
  // insert was rejected outright by the `org creates jobs` policy.
  const { organizationId } = useOrganization();
  const uid = userId ?? undefined;
  const orgId = organizationId ?? undefined;
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["employer-jobs", orgId], enabled: !!orgId,
    queryFn: async () => {
      // The applicant count comes back with the listing so the My Jobs card can
      // show "12 applicants" without a second round trip per job — it is the
      // one number an employer actually scans that list for.
      // Status and date per application too, so each card can say how many
      // are new (not yet looked at) and when the latest one came in.
      const { data } = await supabase
        .from("jobs")
        .select(`${JOB_COLUMNS}, applications(status, created_at)`)
        .eq("employer_id", orgId!)
        .order("created_at", { ascending: false });
      return (data ?? []).map((j: any) => {
        const apps: { status: string; created_at: string }[] = j.applications ?? [];
        const latest = apps.reduce<string | null>((max, a) => (!max || a.created_at > max ? a.created_at : max), null);
        return {
          ...j,
          applicant_count: apps.length,
          new_applicant_count: apps.filter((a) => a.status === "submitted").length,
          latest_applied_at: latest,
        };
      });
    },
  });
  const invalidate = () => qc.invalidateQueries({ queryKey: ["employer-jobs", orgId] });
  // The schema tolerates "" on optional text fields; store null instead so
  // filters (ilike) and displays never see empty strings.
  const normalizeJob = (input: PostJobInput) => ({
    ...input,
    // "Senior manager accountant" → "Senior Manager Accountant", "chro" → "CHRO".
    title: formatJobTitle(input.title),
    location_text: input.location_text ? formatLocation(input.location_text) : input.location_text,
    apply_url: input.apply_url || null,
    nationality_requirement: input.nationality_requirement || null,
    designation: input.designation || null,
    title_ar: input.title_ar || null,
    description_ar: input.description_ar || null,
  });
  async function createJob(input: PostJobInput, skillIds: string[], isFeatured = false, client: JobClient = NO_CLIENT) {
    if (!orgId) throw new Error("You must belong to a company to post a job.");
    const { data, error } = await supabase.from("jobs").insert({ ...normalizeJob(input), ...clientFields(client), employer_id: orgId, is_featured: isFeatured }).select("id").single();
    if (error) throw error;
    if (skillIds.length) {
      const { error: skillsError } = await supabase.from("job_skills").insert(skillIds.map((skill_id) => ({ job_id: data.id, skill_id })));
      if (skillsError) throw skillsError;
    }
    invalidate(); return data.id as string;
  }
  async function updateJob(id: string, input: PostJobInput, skillIds: string[], isFeatured = false, client?: JobClient) {
    const { error } = await supabase.from("jobs").update({ ...normalizeJob(input), ...(client ? clientFields(client) : {}), is_featured: isFeatured }).eq("id", id);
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
   * and suffixes the title so the two are distinguishable in the list. The
   * suffix is data the employer will read, so the caller passes it in their
   * language.
   */
  async function duplicateJob(id: string, copySuffix = "(copy)") {
    if (!orgId) throw new Error("You must belong to a company to duplicate a job.");
    const { data: source, error } = await supabase.from("jobs").select(JOB_COLUMNS).eq("id", id).single();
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
        employer_id: orgId,
        title: `${(fields as { title: string }).title} ${copySuffix}`,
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
  return { uid, organizationId: orgId ?? null, ...query, invalidate, createJob, updateJob, duplicateJob, setStatus };
}
