import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  buildLaunchUrl, type AssessmentKind, type AssessmentStatus,
} from "@talentsouq/shared";
import { supabase } from "../lib/supabase";
import { useOrganization } from "./useOrganization";

export type AssessmentTemplate = {
  id: string;
  name: string;
  kind: AssessmentKind;
  provider: string;
  launch_url: string;
};

export type Assessment = {
  id: string;
  status: AssessmentStatus;
  kind: AssessmentKind | null;
  template_name: string | null;
  score: number | null;
  max_score: number | null;
  result_url: string | null;
  sent_at: string;
  completed_at: string | null;
  candidate_name: string | null;
};

/**
 * Assessment Center (spec Section 6).
 *
 * Deliberately provider-agnostic: a template is a name, a kind, a provider
 * label, and a launch URL. Sending an assessment records the row and returns
 * the URL to open — no vendor API is called, so adding a provider is a row.
 */
export function useAssessmentTemplates() {
  const { organizationId } = useOrganization();
  const qc = useQueryClient();
  const key = ["assessment-templates", organizationId];

  const query = useQuery({
    queryKey: key,
    enabled: !!organizationId,
    queryFn: async (): Promise<AssessmentTemplate[]> => {
      const { data, error } = await supabase
        .from("assessment_templates")
        .select("id, name, kind, provider, launch_url")
        .eq("organization_id", organizationId!)
        .order("name");
      if (error) throw error;
      return (data ?? []) as AssessmentTemplate[];
    },
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: key });

  async function createTemplate(input: {
    name: string; kind: AssessmentKind; provider: string; launch_url: string;
  }) {
    if (!organizationId) throw new Error("No organization.");
    const { error } = await supabase
      .from("assessment_templates")
      .insert({ ...input, organization_id: organizationId });
    if (error) throw error;
    invalidate();
  }

  async function removeTemplate(id: string) {
    const { error } = await supabase.from("assessment_templates").delete().eq("id", id);
    if (error) throw error;
    invalidate();
  }

  return { ...query, templates: query.data ?? [], createTemplate, removeTemplate, invalidate };
}

export function useAssessments(applicationId?: string) {
  const { organizationId } = useOrganization();
  const qc = useQueryClient();
  const key = ["assessments", organizationId, applicationId ?? "all"];

  const query = useQuery({
    queryKey: key,
    enabled: !!organizationId,
    queryFn: async (): Promise<Assessment[]> => {
      let q = supabase
        .from("assessments")
        .select(
          "id, status, score, max_score, result_url, sent_at, completed_at, " +
            "assessment_templates(name, kind), profiles!assessments_seeker_id_fkey(full_name)",
        )
        .eq("organization_id", organizationId!)
        .order("sent_at", { ascending: false });
      if (applicationId) q = q.eq("application_id", applicationId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []).map((a: any) => ({
        id: a.id,
        status: a.status,
        kind: a.assessment_templates?.kind ?? null,
        template_name: a.assessment_templates?.name ?? null,
        score: a.score,
        max_score: a.max_score,
        result_url: a.result_url,
        sent_at: a.sent_at,
        completed_at: a.completed_at,
        candidate_name: a.profiles?.full_name ?? null,
      }));
    },
  });

  const invalidate = () =>
    qc.invalidateQueries({ queryKey: ["assessments", organizationId], exact: false });

  /**
   * Record the assessment and return the URL to hand the candidate.
   * Returns null when the template's launch URL is unusable — the caller must
   * treat that as a misconfigured template rather than opening nothing.
   */
  async function send(input: {
    template: AssessmentTemplate;
    seekerId: string;
    applicationId?: string;
  }): Promise<{ id: string; launchUrl: string | null }> {
    if (!organizationId) throw new Error("No organization.");
    const { data, error } = await supabase
      .from("assessments")
      .insert({
        organization_id: organizationId,
        template_id: input.template.id,
        application_id: input.applicationId ?? null,
        seeker_id: input.seekerId,
      })
      .select("id")
      .single();
    if (error) throw error;
    invalidate();
    return { id: data.id, launchUrl: buildLaunchUrl(input.template.launch_url, data.id) };
  }

  async function cancel(id: string) {
    const { error } = await supabase
      .from("assessments").update({ status: "canceled" }).eq("id", id);
    if (error) throw error;
    invalidate();
  }

  return { ...query, assessments: query.data ?? [], send, cancel, invalidate };
}
