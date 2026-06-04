import { createClient } from "@supabase/supabase-js";
import ws from "ws";
import { URL, SERVICE, makeUser, baseJob } from "./helpers";

it("free employer: cannot feature, capped at 2 active jobs", async () => {
  const e = await makeUser("employer");

  // Feature attempt should be blocked by trigger
  const { error: featErr } = await e.client
    .from("jobs")
    .insert(baseJob(e.id, { is_featured: true }));
  expect(featErr?.message ?? "").toMatch(/Featured listings require a Pro/i);

  // First two active jobs allowed on free plan
  expect((await e.client.from("jobs").insert(baseJob(e.id))).error).toBeNull();
  expect((await e.client.from("jobs").insert(baseJob(e.id))).error).toBeNull();

  // Third active job hits the cap
  const { error: capErr } = await e.client.from("jobs").insert(baseJob(e.id));
  expect(capErr?.message ?? "").toMatch(/up to 2 active jobs/i);
});

it("pro employer: featured allowed and quota lifted", async () => {
  const e = await makeUser("employer");
  const service = createClient(URL, SERVICE, {
    realtime: { transport: ws as unknown as typeof WebSocket },
  });

  // Upgrade to pro via service role (bypasses RLS)
  await service
    .from("subscriptions")
    .upsert({ employer_id: e.id, plan: "pro", status: "active" });

  // Featured job should be allowed now
  expect(
    (await e.client.from("jobs").insert(baseJob(e.id, { is_featured: true })))
      .error
  ).toBeNull();

  // More than 2 active jobs should also be allowed
  for (let i = 0; i < 4; i++) {
    expect(
      (await e.client.from("jobs").insert(baseJob(e.id))).error
    ).toBeNull();
  }
});

it("subscriptions are owner-read-only and client cannot write", async () => {
  const a = await makeUser("employer");
  const b = await makeUser("employer");
  const service = createClient(URL, SERVICE, {
    realtime: { transport: ws as unknown as typeof WebSocket },
  });

  // Insert subscription for employer a via service role
  await service
    .from("subscriptions")
    .upsert({ employer_id: a.id, plan: "pro", status: "active" });

  // Owner can read their own subscription
  const { data: mine } = await a.client
    .from("subscriptions")
    .select("plan")
    .eq("employer_id", a.id);
  expect(mine?.[0]?.plan).toBe("pro");

  // Employer b cannot read employer a's subscription (RLS blocks cross-read)
  const { data: leak } = await b.client
    .from("subscriptions")
    .select("plan")
    .eq("employer_id", a.id);
  expect(leak ?? []).toEqual([]);

  // Client attempt to mutate subscription should be silently blocked (no write policy)
  await a.client
    .from("subscriptions")
    .update({ status: "canceled", plan: "free" })
    .eq("employer_id", a.id);

  // Service role confirms the row is unchanged
  const { data: after } = await service
    .from("subscriptions")
    .select("status")
    .eq("employer_id", a.id)
    .single();
  expect(after!.status).toBe("active"); // unchanged by the client attempt (RLS blocks writes)
});
