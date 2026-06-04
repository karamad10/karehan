import { createClient } from "@supabase/supabase-js";
import ws from "ws";

const URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const ANON = process.env.SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const rnd = () => Math.random().toString(36).slice(2);

async function makeUser(role: "job_seeker" | "employer") {
  const client = createClient(URL, ANON, {
    realtime: { transport: ws as unknown as typeof WebSocket },
  });
  const email = `${rnd()}@example.com`;
  const { error } = await client.auth.signUp({
    email,
    password: "Sup3rSecret",
    options: { data: { role } },
  });
  if (error) throw error;
  await client.auth.signInWithPassword({ email, password: "Sup3rSecret" });
  const { data } = await client.auth.getUser();
  return { client, id: data.user!.id };
}

const baseJob = (employer_id: string, over: Record<string, unknown> = {}) => ({
  employer_id,
  title: "Dev",
  employment_type: "full_time",
  location_mode: "remote",
  description: "x",
  application_deadline: "2999-01-01",
  status: "active",
  ...over,
});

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
