export function notificationRoute(n: { type: string; data: Record<string, unknown> | null }): string | null {
  const d = n.data ?? {};
  if (n.type === "status_update") return d.jobId ? `/(seeker)/job-detail?id=${d.jobId}` : null;
  if (n.type === "application_received") return d.applicationId ? `/(employer)/applicant?applicationId=${d.applicationId}` : null;
  if (n.type === "subscription_activated" || n.type === "payment_failed" || n.type === "subscription_canceled")
    return "/(employer)/billing";
  if (n.type === "message_received") {
    if (!d.applicationId) return null;
    const group = d.recipientRole === "employer" ? "(employer)" : "(seeker)";
    return `/${group}/conversation?applicationId=${d.applicationId}`;
  }
  return null;
}
