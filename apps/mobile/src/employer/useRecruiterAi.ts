import { useState } from "react";
import { AI_FEATURE_COST, type AiFeature } from "@talentsouq/shared";
import { supabase } from "../lib/supabase";
import { useEmployerCredits } from "./useEmployerCredits";

export type JobDescriptionDraft = {
  title: string;
  description: string;
  responsibilities: string[];
  requirements: string[];
  nice_to_have: string[];
};
export type CandidateSummaryDraft = { summary: string; strengths: string[]; gaps: string[] };
export type InterviewQuestionsDraft = { groups: { theme: string; questions: string[] }[] };
export type OfferLetterDraft = { subject: string; body: string };

/**
 * AI Recruiter Assistant (spec Section 4).
 *
 * The credit is charged server-side inside the edge function, before anything
 * is generated — this hook only reports the cost so the UI can show it before
 * the user confirms, and refreshes the balance afterwards.
 */
export function useRecruiterAi() {
  const [isGenerating, setIsGenerating] = useState<AiFeature | null>(null);
  const { invalidate: refreshCredits, balanceOf } = useEmployerCredits();

  const aiBalance = balanceOf("ai");
  const remaining = aiBalance ? Math.max(0, aiBalance.total - aiBalance.used) : 0;

  function costOf(feature: AiFeature): number {
    return AI_FEATURE_COST[feature];
  }
  function canAfford(feature: AiFeature): boolean {
    return remaining >= costOf(feature);
  }

  async function generate<T>(action: AiFeature, payload: Record<string, unknown>): Promise<T> {
    setIsGenerating(action);
    try {
      const { data, error } = await supabase.functions.invoke("ai-recruiter-assist", {
        body: { action, ...payload },
      });
      if (error) {
        // The function returns a structured body on 402/403; surface its
        // message rather than the generic "Edge Function returned a non-2xx".
        const detail = (error as any)?.context?.body;
        let message = error.message;
        try {
          const parsed = typeof detail === "string" ? JSON.parse(detail) : detail;
          if (parsed?.error) message = parsed.error;
        } catch { /* keep the original message */ }
        throw new Error(message);
      }
      return (data as { result: T }).result;
    } finally {
      setIsGenerating(null);
      // The balance moved whether or not generation succeeded.
      refreshCredits();
    }
  }

  return {
    isGenerating,
    remaining,
    costOf,
    canAfford,
    generateJobDescription: (input: {
      title: string; seniority?: string; location?: string;
      employment_type?: string; notes?: string;
    }) => generate<JobDescriptionDraft>("job_description", input),
    generateCandidateSummary: (applicationId: string) =>
      generate<CandidateSummaryDraft>("candidate_summary", { application_id: applicationId }),
    generateInterviewQuestions: (applicationId: string) =>
      generate<InterviewQuestionsDraft>("interview_questions", { application_id: applicationId }),
    generateOfferLetter: (input: {
      applicationId: string; salary?: string; currency?: string;
      start_date?: string; notes?: string;
    }) => generate<OfferLetterDraft>("offer_letter", {
      application_id: input.applicationId,
      salary: input.salary, currency: input.currency,
      start_date: input.start_date, notes: input.notes,
    }),
  };
}
