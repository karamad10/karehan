import { makeUser } from "./helpers";

it("creates the right profile + extension on signup", async () => {
  const seeker = await makeUser("job_seeker");
  const { data: profile } = await seeker.client
    .from("profiles").select("role,onboarding_completed").eq("id", seeker.id).single();
  expect(profile?.role).toBe("job_seeker");
  expect(profile?.onboarding_completed).toBe(false);

  const { data: ext } = await seeker.client
    .from("job_seeker_profiles").select("profile_id").eq("profile_id", seeker.id).single();
  expect(ext?.profile_id).toBe(seeker.id);

  const { error: onboardingError } = await seeker.client
    .from("profiles")
    .update({ onboarding_completed: true })
    .eq("id", seeker.id);
  expect(onboardingError).toBeNull();

  const { data: completed } = await seeker.client
    .from("profiles")
    .select("onboarding_completed")
    .eq("id", seeker.id)
    .single();
  expect(completed?.onboarding_completed).toBe(true);
});

it("prevents one user from reading another user's profile", async () => {
  const a = await makeUser("job_seeker");
  const b = await makeUser("employer");
  const { data } = await a.client.from("profiles").select("id").eq("id", b.id);
  expect(data).toEqual([]); // RLS hides B's row from A
});

it("finalizes a new social signup as an employer", async () => {
  const user = await makeUser("job_seeker");

  const { data: role, error } = await user.client.rpc("set_initial_social_signup_role", {
    requested_role: "employer",
  });

  expect(error).toBeNull();
  expect(role).toBe("employer");

  const { data: profile } = await user.client
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  expect(profile?.role).toBe("employer");

  const { data: employerProfile } = await user.client
    .from("employer_profiles")
    .select("profile_id")
    .eq("profile_id", user.id)
    .single();
  expect(employerProfile?.profile_id).toBe(user.id);
});
