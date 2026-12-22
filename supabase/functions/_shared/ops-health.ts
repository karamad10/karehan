// Pure alert rules for ops-health, kept apart so node --test can import them.

/** Alert limits. A check fails when its value reaches the limit. */
export const LIMITS = {
  functionErrors15m: 1,
  triggerCallFailures15m: 3,
  emailBounces24h: 5,
  emailComplaints24h: 1,
  jobsMissingEmbedding: 1,
  databaseLoad: 0.7,
  databaseFreeMemory: 0.1,
};

/** How busy the database server is: load per processor (1 = full) and share of memory free. */
export type DatabaseLoad = { load: number; freeMemory: number };

/** Reads the figures out of Supabase's metrics page; null when they aren't there. */
export function databaseLoad(metrics: string): DatabaseLoad | null {
  const value = (name: string) => {
    const line = metrics.split("\n").find((l) => l.startsWith(`${name}{`) || l.startsWith(`${name} `));
    return line ? Number(line.slice(line.lastIndexOf(" ") + 1)) : NaN;
  };
  const cpus = new Set([...metrics.matchAll(/^node_cpu_seconds_total\{[^}]*\bcpu="(\d+)"/gm)].map((m) => m[1])).size;
  const load = value("node_load5") / cpus;
  const freeMemory = value("node_memory_MemAvailable_bytes") / value("node_memory_MemTotal_bytes");
  return Number.isFinite(load) && Number.isFinite(freeMemory) ? { load, freeMemory } : null;
}

export type Health = {
  function_errors_15m: Record<string, number>;
  failed_cron_jobs: string[];
  trigger_call_failures_15m: number;
  email_bounces_24h: number;
  email_complaints_24h: number;
  jobs_missing_embedding: number;
};

export function problems(h: Health, database: DatabaseLoad | null = null): string[] {
  const out: string[] = [];
  if (database && database.load >= LIMITS.databaseLoad) {
    out.push(`Database is ${Math.round(database.load * 100)}% busy: consider a bigger size (runbook section 16)`);
  }
  if (database && database.freeMemory < LIMITS.databaseFreeMemory) {
    out.push(`Database has ${Math.round(database.freeMemory * 100)}% memory left: consider a bigger size (runbook section 16)`);
  }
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

