import { createClient } from "@supabase/supabase-js";
import ws from "ws";

const URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const ANON = process.env.SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const rnd = () => Math.random().toString(36).slice(2);
const wsOpts = { realtime: { transport: ws as unknown as typeof WebSocket } };

async function makeUser(role: "job_seeker" | "employer") {
  const client = createClient(URL, ANON, wsOpts);
  const email = `${rnd()}@example.com`;
  const { error } = await client.auth.signUp({ email, password: "Sup3rSecret", options: { data: { role } } });
  if (error) throw error;
  await client.auth.signInWithPassword({ email, password: "Sup3rSecret" });
  const { data } = await client.auth.getUser();
  return { client, id: data.user!.id };
}
const baseJob = (employer_id: string, over: Record<string, unknown> = {}) => ({
  employer_id, title: "Dev", employment_type: "full_time", location_mode: "remote",
  description: "x", application_deadline: "2999-01-01", status: "active", ...over,
});

it("admin-hidden job is excluded from the public feed but visible to its owner", async () => {
  const e = await makeUser("employer");
  const seeker = await makeUser("job_seeker");
  const { data: job } = await e.client.from("jobs").insert(baseJob(e.id)).select("id").single();
  const service = createClient(URL, SERVICE, wsOpts);
  await service.from("jobs").update({ hidden_by_admin: true, moderation_reason: "spam" }).eq("id", job!.id);
  const { data: feed } = await seeker.client.from("jobs").select("id").eq("id", job!.id);
  expect(feed ?? []).toEqual([]);
  const { data: owned } = await e.client.from("jobs").select("id, hidden_by_admin").eq("id", job!.id);
  expect(owned?.[0]?.hidden_by_admin).toBe(true);
});

it("a normal client cannot change another user's status (privileged guard)", async () => {
  const e = await makeUser("employer");
  const other = await makeUser("job_seeker");
  await e.client.from("profiles").update({ status: "suspended" }).eq("id", other.id);
  const service = createClient(URL, SERVICE, wsOpts);
  const { data: row } = await service.from("profiles").select("status").eq("id", other.id).single();
  expect(row!.status).toBe("active");
});

it("an employer cannot clear hidden_by_admin on their own job", async () => {
  const e = await makeUser("employer");
  const { data: job } = await e.client.from("jobs").insert(baseJob(e.id)).select("id").single();
  const service = createClient(URL, SERVICE, wsOpts);
  await service.from("jobs").update({ hidden_by_admin: true }).eq("id", job!.id);
  // employer tries to un-hide their own job
  await e.client.from("jobs").update({ hidden_by_admin: false }).eq("id", job!.id);
  const { data: after } = await service.from("jobs").select("hidden_by_admin").eq("id", job!.id).single();
  expect(after!.hidden_by_admin).toBe(true); // guard reverted the employer's change
});

it("service role can suspend a user; broadcast notifications stay owner-only", async () => {
  const service = createClient(URL, SERVICE, wsOpts);
  const a = await makeUser("job_seeker");
  const b = await makeUser("employer");
  await service.from("profiles").update({ status: "suspended" }).eq("id", a.id);
  const { data: arow } = await service.from("profiles").select("status").eq("id", a.id).single();
  expect(arow!.status).toBe("suspended");
  await service.from("notifications").insert([{ user_id: a.id, type: "broadcast", title: "Hi", body: "seekers only", data: {} }]);
  const { data: aSees } = await a.client.from("notifications").select("type").eq("user_id", a.id);
  expect(aSees!.some((n: any) => n.type === "broadcast")).toBe(true);
  const { data: bLeak } = await b.client.from("notifications").select("id").eq("user_id", a.id);
  expect(bLeak ?? []).toEqual([]);
});
