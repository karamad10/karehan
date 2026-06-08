import { makeUser } from "./helpers";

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
