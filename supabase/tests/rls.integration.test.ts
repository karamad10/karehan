import { createClient } from "@supabase/supabase-js";
import ws from "ws";

const URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const ANON = process.env.SUPABASE_ANON_KEY!; // export before running

const rnd = () => Math.random().toString(36).slice(2);

async function makeUser(role: "job_seeker" | "employer") {
  // Pass ws as the WebSocket transport for Node.js < 22 compatibility
  const client = createClient(URL, ANON, {
    realtime: { transport: ws as unknown as typeof WebSocket },
  });
  const email = `${rnd()}@example.com`;
  const { error } = await client.auth.signUp({
    email, password: "Sup3rSecret", options: { data: { role } },
  });
  if (error) throw error;
  // local stack auto-confirms when email confirmations are disabled in config
  await client.auth.signInWithPassword({ email, password: "Sup3rSecret" });
  const { data } = await client.auth.getUser();
  return { client, id: data.user!.id };
}

it("creates the right profile + extension on signup", async () => {
  const seeker = await makeUser("job_seeker");
  const { data: profile } = await seeker.client
    .from("profiles").select("role").eq("id", seeker.id).single();
  expect(profile?.role).toBe("job_seeker");

  const { data: ext } = await seeker.client
    .from("job_seeker_profiles").select("profile_id").eq("profile_id", seeker.id).single();
  expect(ext?.profile_id).toBe(seeker.id);
});

it("prevents one user from reading another user's profile", async () => {
  const a = await makeUser("job_seeker");
  const b = await makeUser("employer");
  const { data } = await a.client.from("profiles").select("id").eq("id", b.id);
  expect(data).toEqual([]); // RLS hides B's row from A
});
