export function notificationRoute(n: { type: string; data: Record<string, unknown> | null }): string | null {
  const d = n.data ?? {};
  if (n.type === "status_update") return d.jobId ? `/(seeker)/job-detail?id=${d.jobId}` : null;
  if (n.type === "application_received") return d.applicationId ? `/(employer)/applicant?applicationId=${d.applicationId}` : null;
  return null;
}
