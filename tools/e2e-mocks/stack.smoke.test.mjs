// Proves the local test stack is wired end to end: Edge Functions reach the
// mocks (never the real providers), a database trigger reaches a function, and
// the fixtures API works. Needs `scripts/e2e.sh up` and its env (.e2e/env).
import { test } from "node:test";
import assert from "node:assert/strict";

const env = process.env;
const ready = Boolean(env.E2E_FUNCTIONS_URL && env.E2E_MOCKS_URL && env.SUPABASE_SERVICE_ROLE_KEY);
const opts = { skip: ready ? false : "run scripts/e2e.sh up and load .e2e/env first" };

const json = (url, init = {}) =>
  fetch(url, { ...init, headers: { "content-type": "application/json", ...(init.headers ?? {}) } }).then(async (r) => ({
    status: r.status,
    body: await r.json().catch(() => null),
  }));
const mockRequests = async (provider) => (await json(`${env.E2E_MOCKS_URL}/__mock/requests?provider=${provider}`)).body;
const until = async (check, ms = 20000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const value = await check();
    if (value) return value;
    await new Promise((r) => setTimeout(r, 500));
  }
  return null;
};

test("an Edge Function's outside call lands on the mock, not the real provider", opts, async () => {
  await json(`${env.E2E_MOCKS_URL}/__mock/reset`, { method: "POST", body: "{}" });
  const to = `smoke-${Date.now()}@talentsouq.test`;
  const res = await json(`${env.E2E_FUNCTIONS_URL}/send-email`, {
    method: "POST",
    headers: { authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` },
    body: JSON.stringify({ to, subject: "Smoke", html: "<p>smoke</p>" }),
  });
  assert.equal(res.status, 200);
  const sent = await mockRequests("resend");
  assert.equal(sent.length, 1);
  assert.equal(sent[0].body.to, to);
});

test("a function refuses a caller without the service key", opts, async () => {
  const res = await json(`${env.E2E_FUNCTIONS_URL}/send-email`, {
    method: "POST",
    headers: { authorization: `Bearer ${env.SUPABASE_ANON_KEY}` },
    body: "{}",
  });
  assert.equal(res.status, 401);
});

test("a database trigger reaches send-push, which reaches the push mock", opts, async () => {
  await json(`${env.E2E_MOCKS_URL}/__mock/reset`, { method: "POST", body: "{}" });
  const seeker = (await json(`${env.E2E_MOCKS_URL}/__fixtures/user`, { method: "POST", body: JSON.stringify({ role: "job_seeker" }) })).body;
  const rest = (path, body) =>
    json(`${env.SUPABASE_URL}/rest/v1/${path}`, {
      method: "POST",
      headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, prefer: "return=minimal" },
      body: JSON.stringify(body),
    });
  const token = `ExponentPushToken[smoke-${Date.now()}]`;
  assert.ok([201, 204].includes((await rest("push_tokens", { user_id: seeker.id, token })).status));
  const type = "status_update";
  assert.ok([201, 204].includes((await rest("notifications", { user_id: seeker.id, type, title: "Smoke push", body: "trigger path" })).status));
  const pushed = await until(async () => (await mockRequests("expoPush")).find((r) => JSON.stringify(r.body).includes(token)));
  assert.ok(pushed, "the push mock never received the notification");
});

test("the fixtures API refuses unknown routes", opts, async () => {
  assert.equal((await json(`${env.E2E_MOCKS_URL}/__fixtures/nope`)).status, 404);
});
