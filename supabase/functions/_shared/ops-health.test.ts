// Run: node --test supabase/functions/_shared/ops-health.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { type Health, problems } from "./ops-health.ts";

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
  assert.equal(list.length, 6);
  assert.match(list[0], /cv-match \(2\), send-email \(1\)/);
  assert.match(list[1], /job-match-email/);
});

test("small blips stay under the limits", () => {
  assert.deepEqual(problems({ ...healthy, trigger_call_failures_15m: 2, email_bounces_24h: 4 }), []);
});
