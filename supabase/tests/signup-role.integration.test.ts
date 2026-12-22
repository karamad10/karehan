import { createClient } from "@supabase/supabase-js";
import { ANON, SERVICE, URL, rnd, wsOpts } from "./helpers";

// B10: the role in a sign-up request is chosen by whoever sends it. Only
// "employer" may be honoured; everything else becomes a job seeker.
const admin = createClient(URL, SERVICE, wsOpts);
const made: string[] = [];

async function signUpWith(metadata: Record<string, unknown>) {
  const email = `${rnd()}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({
    email, password: "Sup3rSecret", email_confirm: true, user_metadata: metadata,
  });
  if (error) throw error;
  made.push(data.user!.id);
  const { data: profile } = await admin
    .from("profiles").select("role, admin_role").eq("id", data.user!.id).single();
  return { id: data.user!.id, email, profile };
}

afterAll(async () => {
  for (const id of made) await admin.auth.admin.deleteUser(id);
});

it.each(["admin", "ADMIN", "service_role", "", null, ["admin"], { role: "admin" }])(
  "a sign-up asking for role %j becomes a job seeker",
  async (role) => {
    const { profile } = await signUpWith({ role, admin_role: "owner" });
    expect(profile).toEqual({ role: "job_seeker", admin_role: null });
  },
);

it("a sign-up asking for employer still becomes an employer", async () => {
  const { id, profile } = await signUpWith({ role: "employer" });
  expect(profile).toEqual({ role: "employer", admin_role: null });
  const { data } = await admin.from("employer_profiles").select("profile_id").eq("profile_id", id);
  expect(data).toHaveLength(1);
});

it("a signed-in user can't make themselves an admin afterwards", async () => {
  const { id, email } = await signUpWith({ role: "job_seeker" });
  const client = createClient(URL, ANON, wsOpts);
  await client.auth.signInWithPassword({ email, password: "Sup3rSecret" });
  await client.auth.updateUser({ data: { role: "admin", admin_role: "owner" } });
  await client.from("profiles").update({ role: "admin" }).eq("id", id);
  await client.from("profiles").update({ admin_role: "owner" }).eq("id", id);
  const { data } = await admin.from("profiles").select("role, admin_role").eq("id", id).single();
  expect(data).toEqual({ role: "job_seeker", admin_role: null });
});
