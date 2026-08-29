/**
 * Assessment Center (docs/specs/employer-mobile-app.md, Section 6).
 *
 * Provider-agnostic by decision: the app records that an assessment was sent,
 * hands the candidate to the provider's own URL, and accepts a result back via
 * webhook. No vendor SDK is involved, so changing providers is a row in
 * `assessment_templates`.
 */
export const ASSESSMENT_KINDS = ["psychometric", "technical", "english", "video"] as const;
export type AssessmentKind = (typeof ASSESSMENT_KINDS)[number];

export const ASSESSMENT_STATUSES = ["sent", "started", "completed", "expired", "canceled"] as const;
export type AssessmentStatus = (typeof ASSESSMENT_STATUSES)[number];

export function assessmentKindLabel(kind: AssessmentKind): string {
  switch (kind) {
    case "psychometric": return "Psychometric Assessment";
    case "technical": return "Technical Assessment";
    case "english": return "English Language Test";
    case "video": return "Video Screening";
  }
}

export function assessmentStatusLabel(status: AssessmentStatus): string {
  switch (status) {
    case "sent": return "Sent";
    case "started": return "In progress";
    case "completed": return "Completed";
    case "expired": return "Expired";
    case "canceled": return "Canceled";
  }
}

/**
 * Build the candidate's launch URL. `{token}` in the template is replaced with
 * the assessment id, which is what the provider echoes back on its webhook.
 * Returns null for a template with no usable placeholder or a non-https URL —
 * callers must treat that as a misconfigured template rather than opening it.
 */
export function buildLaunchUrl(launchUrl: string, assessmentId: string): string | null {
  if (!/^https:\/\//i.test(launchUrl)) return null;
  return launchUrl.includes("{token}")
    ? launchUrl.replace("{token}", encodeURIComponent(assessmentId))
    : launchUrl;
}
