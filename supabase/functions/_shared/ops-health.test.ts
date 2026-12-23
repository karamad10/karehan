// Run: node --test supabase/functions/_shared/ops-health.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { databaseLoad, type DatabaseLoad, type Health, healthChecks, isUnread } from "./ops-health.ts";

const problems = (h: Health, d: DatabaseLoad | null = null) => healthChecks(h, d).filter((c) => !c.ok).map((c) => c.detail);

const healthy: Health = {
  function_errors_15m: {},
  failed_cron_jobs: [],
  trigger_call_failures_15m: 0,
  email_bounces_24h: 0,
  email_complaints_24h: 0,
  jobs_missing_embedding: 0,
};

test("a healthy summary has no problems", () => {
  assert.deepEqual(problems(healthy), []);
});

test("each failing signal produces one plain-English problem", () => {
  const list = problems({
    function_errors_15m: { "cv-match": 2, "send-email": 1 },
    failed_cron_jobs: ["job-match-email"],
    trigger_call_failures_15m: 3,
    email_bounces_24h: 5,
    email_complaints_24h: 1,
    jobs_missing_embedding: 4,
  });
  assert.equal(list.length, 7);
  assert.match(list[0], /cv-match \(2\)/);
  assert.match(list[1], /send-email \(1\)/);
  assert.match(list[2], /job-match-email/);
});

test("small blips stay under the limits", () => {
  assert.deepEqual(problems({ ...healthy, trigger_call_failures_15m: 2, email_bounces_24h: 4 }), []);
});

const metrics = (load5: number, freeBytes: number) => `# HELP node_load5 5m load average.
node_load15{service_type="db"} 0.01
node_load5{service_type="db"} ${load5}
node_cpu_seconds_total{service_type="db",cpu="0",mode="idle"} 1.8e+06
node_cpu_seconds_total{service_type="db",cpu="0",mode="user"} 16183.41
node_cpu_seconds_total{service_type="db",cpu="1",mode="idle"} 1.8e+06
node_memory_MemAvailable_bytes{service_type="db"} ${freeBytes}
node_memory_MemTotal_bytes{service_type="db"} 1e+09`;

test("database load is counted per processor", () => {
  assert.deepEqual(databaseLoad(metrics(0.5, 5e8)), { load: 0.25, freeMemory: 0.5 });
  assert.equal(databaseLoad("not metrics"), null);
});

test("a busy or full database raises an alert; a quiet or unreadable one doesn't", () => {
  assert.deepEqual(problems(healthy, databaseLoad(metrics(0.5, 5e8))), []);
  assert.deepEqual(problems(healthy, null), []);
  assert.match(problems(healthy, databaseLoad(metrics(1.6, 5e8)))[0], /80% busy/);
  assert.match(problems(healthy, databaseLoad(metrics(0.5, 5e7)))[0], /5% memory left/);
});

test("only the readings that failed count as unread", () => {
  assert.equal(isUnread("Database load", healthy, null), true);
  assert.equal(isUnread("Email bounces", healthy, null), false);
  assert.equal(isUnread("Function errors: cv-match", null, { load: 0, freeMemory: 1 }), true);
  assert.equal(isUnread("Function errors: cv-match", healthy, null), false);
  assert.equal(isUnread("Website home", null, null), false);
});
