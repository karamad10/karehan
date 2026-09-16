export function notificationRoute(n: { type: string; data: Record<string, unknown> | null }): string | null {
  const d = n.data ?? {};
  if (n.type === "status_update" || n.type === "job_alert") return d.jobId ? `/(seeker)/job-detail?id=${d.jobId}` : null;
  if (n.type === "invite_received") return "/(seeker)/invites";
  // Interview Center (spec Section 5) notifies the candidate; their view of an
  // interview is the application it hangs off.
  if (n.type === "interview_scheduled") return "/(seeker)/applications";
  if (n.type === "ai_match") return d.audience === "employer" ? "/(employer)/matches" : "/(seeker)/matches";
  if (n.type === "application_received") return d.applicationId ? `/(employer)/applicant?applicationId=${d.applicationId}` : null;
  if (n.type === "subscription_activated" || n.type === "payment_failed" || n.type === "subscription_canceled")
    return "/(employer)/billing";
  // A quota warning is about a balance, so it opens the balances screen rather
  // than billing — the useful next action is seeing which gauge is nearly full.
  if (n.type === "quota_warning") return "/(employer)/credits";
  return null;
}
