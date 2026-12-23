// Run: node --test supabase/functions/_shared/ops-alert.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { dailyMessage, decide, downMessage, pageIsUp, silentProblem, upMessage, webhookIsUp } from "./ops-alert.ts";

const T0 = "2026-12-23T00:00:00.000Z";
const T1 = "2026-12-23T00:10:00.000Z";
const bad = { name: "Website home", ok: false, detail: "HTTP 500" };
const good = { name: "Website home", ok: true };

test("one failure stays quiet; the second in a row alerts", () => {
  const first = decide([], [bad], T0);
  assert.equal(first.down.length, 0);
  const second = decide(first.open, [bad], T1);
  assert.equal(second.down.length, 1);
  assert.equal(second.open[0].since, T0);
});

test("an alerted problem is announced once, then once more when it recovers", () => {
  const open = [{ name: "Website home", fails: 2, alerted: true, since: T0, detail: "HTTP 500" }];
  assert.equal(decide(open, [bad], T1).down.length, 0);
  const recovered = decide(open, [good], T1);
  assert.deepEqual([recovered.up.length, recovered.open.length], [1, 0]);
});

test("a blip that never alerted clears without a message", () => {
  const open = decide([], [bad], T0).open;
  const next = decide(open, [good], T1);
  assert.deepEqual([next.up.length, next.open.length], [0, 0]);
});

test("the pre-launch password prompt counts as up; any other 401 doesn't", () => {
  assert.equal(pageIsUp(200, null), true);
  assert.equal(pageIsUp(401, 'Basic realm="TalentSouq (pre-launch)"'), true);
  assert.equal(pageIsUp(401, null), false);
  assert.equal(pageIsUp(500, null), false);
});

test("a webhook must refuse an unsigned call", () => {
  assert.equal(webhookIsUp(400, "bad signature: no header"), true);
  assert.equal(webhookIsUp(401, "bad signature"), true);
  for (const status of [404, 500, 200, 0]) assert.equal(webhookIsUp(status, "bad signature"), false);
  // Supabase's own login check in front of the function: real events would be refused too.
  assert.equal(webhookIsUp(401, '{"code":"UNAUTHORIZED_NO_AUTH_HEADER"}'), false);
});

test("a counted error alerts at once: it may be out of the 15-minute window by the next run", () => {
  const error = { name: "Function errors: cv-match", ok: false, detail: "cv-match (1)", atOnce: true };
  const first = decide([], [error], T0);
  assert.equal(first.down.length, 1);
  first.open[0].alerted = true;
  // Next run: the function is no longer in the list, so the problem is over.
  const next = decide(first.open, [], T1);
  assert.equal(next.up.length, 1);
  assert.match(upMessage(next.up).text, /no new errors/);
});

test("a second problem alerts while the first is still open", () => {
  const bounces = { name: "Email bounces", fails: 6, alerted: true, since: T0, detail: "5" };
  const { down } = decide([bounces], [
    { name: "Email bounces", ok: false, detail: "5" },
    { name: "Function errors: stripe-webhook", ok: false, detail: "40", atOnce: true },
  ], T1);
  assert.deepEqual(down.map((c) => c.name), ["Function errors: stripe-webhook"]);
});

test("a check that couldn't be read stays open instead of counting as recovered", () => {
  const open = [{ name: "Email bounces", fails: 2, alerted: true, since: T0, detail: "5" }];
  const next = decide(open, [], T1, () => true);
  assert.deepEqual([next.open.length, next.up.length, next.down.length], [1, 0, 0]);
});

test("messages name the problem", () => {
  const c = { name: "Website home", fails: 2, alerted: true, since: T0, detail: "HTTP 500" };
  assert.match(downMessage([c]).title, /Website home/);
  assert.match(downMessage([c]).text, /HTTP 500/);
  assert.match(upMessage([c]).text, /working again/);
  assert.match(dailyMessage([], null).title, /all green/);
  assert.match(dailyMessage([c], null).title, /1 problem/);
  assert.match(dailyMessage([], "last ran 60 minutes ago").title, /1 problem/);
});

test("a stopped check is noticed after three missed runs", () => {
  assert.equal(silentProblem(T0, new Date("2026-12-23T00:20:00Z")), null);
  assert.match(silentProblem(T0, new Date("2026-12-23T01:00:00Z"))!, /60 minutes ago/);
  assert.match(silentProblem(null, new Date())!, /no recorded run/);
});
