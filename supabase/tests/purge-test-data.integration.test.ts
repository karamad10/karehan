import { createClient } from "@supabase/supabase-js";
import { URL, ANON, SERVICE, wsOpts, makeUser, postJob } from "./helpers";

/** The admin panel's launch clean-up (`purge_test_data`). */
const anon = () => createClient(URL, ANON, wsOpts);
const service = () => createClient(URL, SERVICE, wsOpts);

// A local database carries seeded test accounts and jobs; the purge must not
// take them with it, so they are set aside for the run and put back after.
let seededProfiles: string[] = [];
let seededJobs: string[] = [];
beforeAll(async () => {
  const db = service();
  seededProfiles = ((await db.from("profiles").select("id").eq("is_test_data", true)).data ?? []).map((r) => r.id);
  seededJobs = ((await db.from("jobs").select("id").eq("is_test_data", true)).data ?? []).map((r) => r.id);
  for (let i = 0; i < seededProfiles.length; i += 200) await db.from("profiles").update({ is_test_data: false }).in("id", seededProfiles.slice(i, i + 200));
  for (let i = 0; i < seededJobs.length; i += 200) await db.from("jobs").update({ is_test_data: false }).in("id", seededJobs.slice(i, i + 200));
});
afterAll(async () => {
  const db = service();
  for (let i = 0; i < seededProfiles.length; i += 200) await db.from("profiles").update({ is_test_data: true }).in("id", seededProfiles.slice(i, i + 200));
  for (let i = 0; i < seededJobs.length; i += 200) await db.from("jobs").update({ is_test_data: true }).in("id", seededJobs.slice(i, i + 200));
});

async function premium(id: string) {
  const now = Date.now();
  await service().from("subscriptions").upsert({
    employer_id: id, plan: "premium", status: "active", billing_mode: "upfront",
    term_start: new Date(now - 30 * 864e5).toISOString(), term_end: new Date(now + 335 * 864e5).toISOString(),
  });
}

it("deletes marked accounts with their jobs and applications, and keeps everyone else", async () => {
  const testEmployer = await makeUser("employer");
  const testSeeker = await makeUser("job_seeker");
  const realEmployer = await makeUser("employer");
  await premium(testEmployer.id);
  await premium(realEmployer.id);

  const testJob = await postJob(testEmployer);
  const realJob = await postJob(realEmployer);
  const flaggedRealJob = await postJob(realEmployer);
  await service().from("jobs").update({ is_test_data: true }).eq("id", flaggedRealJob);

  // A test seeker applied to a real job: the application goes with the account.
  const { error: applyError } = await testSeeker.client.from("applications").insert({ job_id: realJob, seeker_id: testSeeker.id });
  expect(applyError).toBeNull();

  await service().from("profiles").update({ is_test_data: true }).in("id", [testEmployer.id, testSeeker.id]);

  const { data, error } = await service().rpc("purge_test_data");
  expect(error).toBeNull();
  const result = data as { deleted_accounts: number; deleted_jobs: number; account_ids: string[] };
  expect(result.account_ids).toEqual(expect.arrayContaining([testEmployer.id, testSeeker.id]));

  const db = service();
  expect((await db.from("profiles").select("id").in("id", [testEmployer.id, testSeeker.id])).data).toEqual([]);
  expect((await db.from("jobs").select("id").in("id", [testJob, flaggedRealJob])).data).toEqual([]);
  expect((await db.from("applications").select("id").eq("seeker_id", testSeeker.id)).data).toEqual([]);
  expect((await db.from("profiles").select("id").eq("id", realEmployer.id)).data).toHaveLength(1);
  expect((await db.from("jobs").select("id").eq("id", realJob)).data).toHaveLength(1);
});

it("never deletes an admin, even one marked as test data", async () => {
  const admin = await makeUser("job_seeker");
  await service().from("profiles").update({ role: "admin", is_test_data: true }).eq("id", admin.id);
  await service().rpc("purge_test_data");
  expect((await service().from("profiles").select("id").eq("id", admin.id)).data).toHaveLength(1);
  await service().from("profiles").update({ is_test_data: false }).eq("id", admin.id);
});

it("only the service role can run it", async () => {
  const user = await makeUser("employer");
  for (const client of [anon(), user.client]) {
    const { error } = await client.rpc("purge_test_data");
    expect(error?.code).toBe("42501");
  }
});
