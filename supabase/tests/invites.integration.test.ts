import { makeUser, postJob } from "./helpers";

it("employer can browse any seeker's profile (directory), even with no application", async () => {
  const emp = await makeUser("employer");
  const seeker = await makeUser("job_seeker");

  // Directory RLS: employer reads seeker profile without a shared application.
  const { data, error } = await emp.client
    .from("job_seeker_profiles")
    .select("profile_id")
    .eq("profile_id", seeker.id);
  expect(error).toBeNull();
  expect((data ?? []).length).toBe(1);

  // A seeker still cannot browse another seeker's profile.
  const other = await makeUser("job_seeker");
  const { data: blocked } = await other.client
    .from("job_seeker_profiles")
    .select("profile_id")
    .eq("profile_id", seeker.id);
  expect(blocked ?? []).toEqual([]);
});

it("employer invites a seeker for their own job; seeker receives an invite + notification", async () => {
  const emp = await makeUser("employer");
  const seeker = await makeUser("job_seeker");
  const jobId = await postJob(emp);

  const { error } = await emp.client
    .from("job_invites")
    .insert({ job_id: jobId, employer_id: emp.id, seeker_id: seeker.id, message: "Come apply" });
  expect(error).toBeNull();

  // Seeker sees the invite addressed to them.
  const { data: mine } = await seeker.client
    .from("job_invites")
    .select("id, status, message")
    .eq("seeker_id", seeker.id);
  expect((mine ?? []).length).toBe(1);
  expect(mine?.[0]?.status).toBe("sent");

  // The notify trigger created an invite_received notification for the seeker.
  const { data: notifs } = await seeker.client
    .from("notifications")
    .select("type")
    .eq("user_id", seeker.id)
    .eq("type", "invite_received");
  expect((notifs ?? []).length).toBe(1);

  // Duplicate invite for the same (job, seeker) is rejected.
  const { error: dup } = await emp.client
    .from("job_invites")
    .insert({ job_id: jobId, employer_id: emp.id, seeker_id: seeker.id });
  expect(dup).not.toBeNull();
});

it("an employer cannot invite to another employer's job", async () => {
  const owner = await makeUser("employer");
  const intruder = await makeUser("employer");
  const seeker = await makeUser("job_seeker");
  const jobId = await postJob(owner);

  const { error } = await intruder.client
    .from("job_invites")
    .insert({ job_id: jobId, employer_id: intruder.id, seeker_id: seeker.id });
  expect(error).not.toBeNull(); // RLS with-check + ownership
});

it("seeker can respond (status) but cannot reassign the invite", async () => {
  const emp = await makeUser("employer");
  const seeker = await makeUser("job_seeker");
  const intruderSeeker = await makeUser("job_seeker");
  const jobId = await postJob(emp);
  await emp.client.from("job_invites").insert({ job_id: jobId, employer_id: emp.id, seeker_id: seeker.id });
  const { data: inv } = await seeker.client.from("job_invites").select("id").eq("seeker_id", seeker.id).single();

  // Seeker accepts + attempts to tamper with seeker_id; guard preserves it.
  await seeker.client.from("job_invites").update({ status: "accepted", seeker_id: intruderSeeker.id }).eq("id", inv!.id);
  const { data: after } = await seeker.client.from("job_invites").select("status, seeker_id").eq("id", inv!.id).single();
  expect(after!.status).toBe("accepted");
  expect(after!.seeker_id).toBe(seeker.id); // guard preserved it

  // A different seeker cannot read or respond to it.
  const { data: blocked } = await intruderSeeker.client.from("job_invites").select("id").eq("id", inv!.id);
  expect(blocked ?? []).toEqual([]);
});

it("external apply records is_external and does NOT notify the employer", async () => {
  const emp = await makeUser("employer");
  const seeker = await makeUser("job_seeker");
  const jobId = await postJob(emp);

  const { error } = await seeker.client
    .from("applications")
    .insert({ job_id: jobId, seeker_id: seeker.id, is_external: true });
  expect(error).toBeNull();

  // No "application_received" notification for the employer on an external apply.
  const { data: notifs } = await emp.client
    .from("notifications")
    .select("type")
    .eq("user_id", emp.id)
    .eq("type", "application_received");
  expect(notifs ?? []).toEqual([]);
});

it("a normal (in-app) apply still notifies the employer", async () => {
  const emp = await makeUser("employer");
  const seeker = await makeUser("job_seeker");
  const jobId = await postJob(emp);

  await seeker.client.from("applications").insert({ job_id: jobId, seeker_id: seeker.id });

  const { data: notifs } = await emp.client
    .from("notifications")
    .select("type")
    .eq("user_id", emp.id)
    .eq("type", "application_received");
  expect((notifs ?? []).length).toBe(1);
});

it("seeker updates own last_active_at; employer can read it for ranking", async () => {
  const emp = await makeUser("employer");
  const seeker = await makeUser("job_seeker");

  const ts = new Date().toISOString();
  const { error } = await seeker.client.from("profiles").update({ last_active_at: ts }).eq("id", seeker.id);
  expect(error).toBeNull();

  // Employer reads the seeker's activity via the directory policy.
  const { data } = await emp.client.from("profiles").select("last_active_at").eq("id", seeker.id).single();
  expect(data?.last_active_at).not.toBeNull();
});

it("feedback is owner-only", async () => {
  const a = await makeUser("job_seeker");
  const b = await makeUser("job_seeker");
  const { error } = await a.client.from("app_feedback").insert({ user_id: a.id, topic: "apply_status", helpful: true });
  expect(error).toBeNull();

  // Another user cannot read it.
  const { data: blocked } = await b.client.from("app_feedback").select("topic").eq("user_id", a.id);
  expect(blocked ?? []).toEqual([]);

  // Cannot insert feedback as someone else.
  const { error: spoof } = await b.client.from("app_feedback").insert({ user_id: a.id, topic: "x", helpful: false });
  expect(spoof).not.toBeNull();
});
