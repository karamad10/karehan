import { createClient } from "@supabase/supabase-js";
import ws from "ws";

const URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const ANON = process.env.SUPABASE_ANON_KEY!;

const rnd = () => Math.random().toString(36).slice(2);

async function makeSeeker() {
  const client = createClient(URL, ANON, {
    realtime: { transport: ws as unknown as typeof WebSocket },
  });
  const email = `${rnd()}@example.com`;
  const { error } = await client.auth.signUp({
    email,
    password: "Sup3rSecret",
    options: { data: { role: "job_seeker" } },
  });
  if (error) throw error;
  await client.auth.signInWithPassword({ email, password: "Sup3rSecret" });
  const { data } = await client.auth.getUser();
  return { client, id: data.user!.id };
}

it("owner can add experience; another user cannot read it", async () => {
  const a = await makeSeeker();
  const b = await makeSeeker();

  const { error: insErr } = await a.client.from("work_experience").insert({
    profile_id: a.id,
    title: "Dev",
    company: "X",
    start_date: "2020-01-01",
  });
  expect(insErr).toBeNull();

  const { data: mine } = await a.client
    .from("work_experience")
    .select("id")
    .eq("profile_id", a.id);
  expect(mine!.length).toBe(1);

  const { data: theirs } = await b.client
    .from("work_experience")
    .select("id")
    .eq("profile_id", a.id);
  expect(theirs).toEqual([]);
});

it("predefined skills readable; two users can add the same custom skill via RPC and read it", async () => {
  const a = await makeSeeker(); const b = await makeSeeker();
  const { data: predef } = await a.client.from("skills").select("id").eq("is_custom", false).limit(1);
  expect(predef!.length).toBe(1);
  const name = "Welding-" + rnd();
  const { error: aErr } = await a.client.rpc("add_or_link_skill", { p_name: name });
  expect(aErr).toBeNull();
  const { error: bErr } = await b.client.rpc("add_or_link_skill", { p_name: name }); // must NOT throw 23505
  expect(bErr).toBeNull();
  // B can read the linked skill's name (via the updated SELECT policy)
  const { data: bSkills } = await b.client.from("job_seeker_skills").select("skill_id, skills(name)").eq("profile_id", b.id);
  expect(bSkills!.some((s: any) => s.skills?.name === name)).toBe(true);
});
