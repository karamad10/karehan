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

/** What each reading is called in an alert. One name per kind of problem, so a new one is never hidden by an open one. */
const LOAD = "Database load";
const MEMORY = "Database memory";
const CRON = "Scheduled jobs";
const CALLS = "Database-to-function calls";
const BOUNCES = "Email bounces";
const COMPLAINTS = "Spam complaints";
const EMBEDDINGS = "Job match data";
/** Followed by the function's name. */
export const FUNCTION_ERRORS = "Function errors: ";
const FROM_QUERY = [CRON, CALLS, BOUNCES, COMPLAINTS, EMBEDDINGS];

/**
 * `atOnce`: counted over the last 15 minutes and checked every 10, so the count
 * may be gone by the next run. These alert the first time.
 */
export type HealthCheck = { name: string; ok: boolean; detail: string; atOnce?: boolean };

/** Either reading may be null (no answer): its checks are then left out. See `isUnread`. */
export function healthChecks(h: Health | null, database: DatabaseLoad | null = null): HealthCheck[] {
  const out: HealthCheck[] = [];
  if (database) {
    out.push({
      name: LOAD, ok: database.load < LIMITS.databaseLoad,
      detail: `Database is ${Math.round(database.load * 100)}% busy: consider a bigger size (runbook section 16)`,
    }, {
      name: MEMORY, ok: database.freeMemory >= LIMITS.databaseFreeMemory,
      detail: `Database has ${Math.round(database.freeMemory * 100)}% memory left: consider a bigger size (runbook section 16)`,
    });
  }
  if (!h) return out;
  for (const [fn, n] of Object.entries(h.function_errors_15m)) {
    out.push({
      name: FUNCTION_ERRORS + fn, ok: n < LIMITS.functionErrors15m, atOnce: true,
      detail: `Edge function errors in the last 15 min: ${fn} (${n})`,
    });
  }
  out.push(
    { name: CRON, ok: !h.failed_cron_jobs.length, detail: `Scheduled job failed on its last run: ${h.failed_cron_jobs.join(", ")}` },
    {
      name: CALLS, ok: h.trigger_call_failures_15m < LIMITS.triggerCallFailures15m, atOnce: true,
      detail: `${h.trigger_call_failures_15m} database-to-function calls failed in the last 15 min`,
    },
    { name: BOUNCES, ok: h.email_bounces_24h < LIMITS.emailBounces24h, detail: `${h.email_bounces_24h} emails bounced in 24 h` },
    { name: COMPLAINTS, ok: h.email_complaints_24h < LIMITS.emailComplaints24h, detail: `${h.email_complaints_24h} spam complaints in 24 h` },
    {
      name: EMBEDDINGS, ok: h.jobs_missing_embedding < LIMITS.jobsMissingEmbedding,
      detail: `${h.jobs_missing_embedding} active jobs have no match data (embedding)`,
    },
  );
  return out;
}

/** Could this check not be read this time? Then an open problem stays open: no answer is not a recovery. */
export function isUnread(name: string, h: Health | null, database: DatabaseLoad | null): boolean {
  if (!database && (name === LOAD || name === MEMORY)) return true;
  return !h && (FROM_QUERY.includes(name) || name.startsWith(FUNCTION_ERRORS));
}
