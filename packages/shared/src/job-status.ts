import type { JobStatus } from "./job-types";
export function isExpired(deadline: string | null | undefined): boolean {
  if (!deadline) return false;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return new Date(deadline) < today;
}
export function isVisibleToSeekers(job: { status: JobStatus | string; application_deadline: string | null }): boolean {
  return job.status === "active" && !isExpired(job.application_deadline);
}
