export function notificationRoute(n: { type: string; data: Record<string, unknown> | null }): string | null {
  const d = n.data ?? {};
  if (n.type === "status_update" || n.type === "job_alert") return d.jobId ? `/(seeker)/job-detail?id=${d.jobId}` : null;
  if (n.type === "invite_received") return "/(seeker)/invites";
  if (n.type === "ai_match") return d.audience === "employer" ? "/(employer)/matches" : "/(seeker)/matches";
  if (n.type === "application_received") return d.applicationId ? `/(employer)/applicant?applicationId=${d.applicationId}` : null;
  if (n.type === "subscription_activated" || n.type === "payment_failed" || n.type === "subscription_canceled")
    return "/(employer)/billing";
  return null;
}
