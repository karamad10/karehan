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
  assert.deepEqual([400, 401, 404, 500, 200, 0].map(webhookIsUp), [true, true, false, false, false, false]);
});

test("messages name the problem", () => {
  const c = { name: "Website home", fails: 2, alerted: true, since: T0, detail: "HTTP 500" };
  assert.match(downMessage([c]).title, /Website home/);
  assert.match(downMessage([c]).text, /HTTP 500/);
  assert.match(upMessage([c]).text, /working again/);
  assert.match(dailyMessage([]).title, /all green/);
  assert.match(dailyMessage([c]).title, /1 problem/);
});

test("a stopped check is noticed after three missed runs", () => {
  assert.equal(silentProblem(T0, new Date("2026-12-23T00:20:00Z")), null);
  assert.match(silentProblem(T0, new Date("2026-12-23T01:00:00Z"))!, /60 minutes ago/);
  assert.equal(silentProblem(null, new Date()), null);
});
