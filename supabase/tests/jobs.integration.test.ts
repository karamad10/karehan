import { createClient } from "@supabase/supabase-js";
import ws from "ws";

const URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const ANON = process.env.SUPABASE_ANON_KEY!;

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

it("employer posts an active job; seeker reads it; employer B cannot edit A's job", async () => {
  const a = await makeUser("employer");
  const b = await makeUser("employer");
  const s = await makeUser("job_seeker");

  const { data: job, error } = await a.client
    .from("jobs")
    .insert(baseJob(a.id))
    .select("id")
    .single();
  expect(error).toBeNull();

  const { data: seen } = await s.client
    .from("jobs")
    .select("id")
    .eq("id", job!.id);
  expect(seen!.length).toBe(1);

  const { data: upd } = await b.client
    .from("jobs")
    .update({ title: "hacked" })
    .eq("id", job!.id)
    .select("id");
  expect(upd ?? []).toEqual([]);
});

it("paused jobs are hidden from seekers; bookmarks are per-seeker", async () => {
  const e = await makeUser("employer");
  const s1 = await makeUser("job_seeker");
  const s2 = await makeUser("job_seeker");

  const { data: paused } = await e.client
    .from("jobs")
    .insert(baseJob(e.id, { status: "paused", title: "Hidden" }))
    .select("id")
    .single();

  const { data: seen } = await s1.client
    .from("jobs")
    .select("id")
    .eq("id", paused!.id);
  expect(seen ?? []).toEqual([]);

  const { data: act } = await e.client
    .from("jobs")
    .insert(baseJob(e.id, { title: "Open" }))
    .select("id")
    .single();

  const { error: bmErr } = await s1.client
    .from("job_bookmarks")
    .insert({ seeker_id: s1.id, job_id: act!.id });
  expect(bmErr).toBeNull();

  const { data: s2Sees } = await s2.client
    .from("job_bookmarks")
    .select("job_id")
    .eq("seeker_id", s1.id);
  expect(s2Sees ?? []).toEqual([]);
});

it("a seeker can read an employer's company profile (for the job snippet)", async () => {
  const e = await makeUser("employer");
  const s = await makeUser("job_seeker");

  await e.client
    .from("employer_profiles")
    .update({ company_name: "Acme" })
    .eq("profile_id", e.id);

  const { data } = await s.client
    .from("employer_profiles")
    .select("company_name")
    .eq("profile_id", e.id)
    .single();
  expect(data?.company_name).toBe("Acme");
});
