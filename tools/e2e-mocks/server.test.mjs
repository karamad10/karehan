import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createMockServer, embedText, sampleFromSchema, EMBEDDING_DIMENSIONS } from "./server.mjs";
import { stripeSignature } from "./stripe.mjs";

test("sampleFromSchema fills every property with the right type", () => {
  const value = sampleFromSchema({
    type: "object",
    properties: {
      title: { type: "string" },
      level: { type: "string", enum: ["junior", "senior"] },
      years: { type: "integer" },
      score: { type: "number" },
      remote: { type: "boolean" },
      skills: { type: "array", items: { type: "string" } },
      note: { anyOf: [{ type: "null" }, { type: "string" }] },
    },
  });
  assert.equal(typeof value.title, "string");
  assert.equal(value.level, "junior");
  assert.equal(value.years, 3);
  assert.equal(typeof value.score, "number");
  assert.equal(value.remote, true);
  assert.equal(value.skills.length, 2);
  assert.equal(typeof value.note, "string");
});

test("embedText is a deterministic unit vector, and shared words mean similarity", () => {
  const a = embedText("senior react developer dubai");
  assert.equal(a.length, EMBEDDING_DIMENSIONS);
  assert.deepEqual(a, embedText("senior react developer dubai"));
  const dot = (x, y) => x.reduce((s, v, i) => s + v * y[i], 0);
  assert.ok(Math.abs(dot(a, a) - 1) < 1e-9);
  assert.ok(dot(a, embedText("react developer")) > dot(a, embedText("nurse riyadh")));
});

test("stripeSignature matches Stripe's documented scheme", () => {
  const header = stripeSignature('{"a":1}', "whsec_x", 1700000000);
  const expected = createHmac("sha256", "whsec_x").update('1700000000.{"a":1}').digest("hex");
  assert.equal(header, `t=1700000000,v1=${expected}`);
});

test("server records requests, follows scripts and failures, and resets", async () => {
  const { server } = createMockServer();
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, body) => fetch(base + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  try {
    const structured = await (await post("/anthropic", { model: "m", output_config: { format: { type: "json_schema", schema: { type: "object", properties: { ok: { type: "boolean" } } } } } })).json();
    assert.deepEqual(JSON.parse(structured.content[0].text), { ok: true });

    await post("/__mock/script", { provider: "resend", status: 422, body: { error: "bad" } });
    assert.equal((await post("/resend", { to: "a@b.c" })).status, 422);
    assert.equal((await post("/resend", { to: "a@b.c" })).status, 200);

    await post("/__mock/fail", { provider: "expoPush", status: 503 });
    assert.equal((await post("/expoPush", [{ to: "x" }])).status, 503);

    const emails = await (await fetch(`${base}/__mock/requests?provider=resend`)).json();
    assert.equal(emails.length, 2);
    assert.equal(emails[0].body.to, "a@b.c");

    await post("/__mock/reset", {});
    assert.equal((await post("/expoPush", [{ to: "x" }, { to: "y" }])).status, 200);
    assert.equal((await (await fetch(`${base}/__mock/requests`)).json()).length, 1);
    assert.match(await (await fetch(`${base}/jobNews`)).text(), /<rss/);
  } finally {
    server.close();
  }
});

test("fixtures refuse any Supabase that isn't local, so tests can never touch production", async () => {
  const { createFixtures } = await import("./fixtures.mjs");
  assert.throws(() => createFixtures({ supabaseUrl: "https://mosozzwqubqrbarrpijn.supabase.co", serviceKey: "x" }), /refuse non-local/);
  assert.equal(createFixtures({ supabaseUrl: "", serviceKey: "" }), null);
  assert.ok(createFixtures({ supabaseUrl: "http://127.0.0.1:54321", serviceKey: "x" }));
});
