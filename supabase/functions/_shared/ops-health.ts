// Pure alert rules for ops-health, kept apart so node --test can import them.

/** Alert limits. A check fails when its value reaches the limit. */
export const LIMITS = {
  functionErrors15m: 1,
  triggerCallFailures15m: 3,
  emailBounces24h: 5,
  emailComplaints24h: 1,
  jobsMissingEmbedding: 1,
};

export type Health = {
  function_errors_15m: Record<string, number>;
  failed_cron_jobs: string[];
  trigger_call_failures_15m: number;
  email_bounces_24h: number;
  email_complaints_24h: number;
  jobs_missing_embedding: number;
};

export function problems(h: Health): string[] {
  const out: string[] = [];
  const fnTotal = Object.values(h.function_errors_15m).reduce((a, b) => a + b, 0);
  if (fnTotal >= LIMITS.functionErrors15m) {
    const names = Object.entries(h.function_errors_15m).map(([k, v]) => `${k} (${v})`).join(", ");
    out.push(`Edge function errors in the last 15 min: ${names}`);
  }
  if (h.failed_cron_jobs.length) out.push(`Scheduled job failed on its last run: ${h.failed_cron_jobs.join(", ")}`);
  if (h.trigger_call_failures_15m >= LIMITS.triggerCallFailures15m) {
    out.push(`${h.trigger_call_failures_15m} database-to-function calls failed in the last 15 min`);
  }
  if (h.email_bounces_24h >= LIMITS.emailBounces24h) out.push(`${h.email_bounces_24h} emails bounced in 24 h`);
  if (h.email_complaints_24h >= LIMITS.emailComplaints24h) {
    out.push(`${h.email_complaints_24h} spam complaints in 24 h`);
  }
  if (h.jobs_missing_embedding >= LIMITS.jobsMissingEmbedding) {
    out.push(`${h.jobs_missing_embedding} active jobs have no match data (embedding)`);
  }
  return out;
}

