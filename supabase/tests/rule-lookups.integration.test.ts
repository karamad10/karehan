// B9 · The security rules look things up once per request (migration
// 20261223090000). These are the people the rewritten rules must still tell apart.
import { createClient } from "@supabase/supabase-js";
import { SERVICE, URL, makeUser, postJob, rnd, wsOpts } from "./helpers";

const admin = createClient(URL, SERVICE, wsOpts);
type User = Awaited<ReturnType<typeof makeUser>>;
let owner: User, manager: User, stranger: User, applicant: User, other: User;
let job: string, secondJob: string, customSkill: string;

beforeAll(async () => {
  [owner, manager, stranger, applicant, other] = await Promise.all([
    makeUser("employer"), makeUser("job_seeker"), makeUser("job_seeker"), makeUser("job_seeker"), makeUser("job_seeker")]);
  // The free plan has one login per company; this test needs a second one.
  await admin.from("subscriptions").upsert({
    employer_id: owner.id, plan: "premium", status: "active", billing_mode: "upfront",
    term_start: new Date(Date.now() - 864e5).toISOString(), term_end: new Date(Date.now() + 300 * 864e5).toISOString(),
  });
  job = await postJob(owner);
  secondJob = await postJob(owner);
  for (const job_id of [job, secondJob]) {
    const { error } = await applicant.client.from("applications").insert({ job_id, seeker_id: applicant.id });
    if (error) throw error;
  }
  const { error: member } = await admin.from("organization_members")
    .upsert({ organization_id: owner.id, user_id: manager.id, role: "hiring_manager" });
  if (member) throw member;
  await admin.from("job_assignments").insert({ job_id: job, user_id: manager.id });
  const name = `Custom ${rnd()}`;
  const { data, error } = await applicant.client.from("skills")
    .insert({ name, name_normalized: name.toLowerCase(), is_custom: true, created_by: applicant.id }).select("id").single();
  if (error) throw error;
  customSkill = data!.id;
  await applicant.client.from("job_seeker_skills").insert({ profile_id: applicant.id, skill_id: customSkill });
});

const count = async (u: User, table: string, column: string, value: string) => {
  const { data, error } = await u.client.from(table).select(column).eq(column, value);
  if (error) throw error;
  return data!.length;
};

test("a hiring manager sees applicants of the assigned job only", async () => {
  expect(await count(owner, "applications", "job_id", job)).toBe(1);
  expect(await count(manager, "applications", "job_id", job)).toBe(1);
  expect(await count(manager, "applications", "job_id", secondJob)).toBe(0);
  expect(await count(stranger, "applications", "job_id", job)).toBe(0);
});

test("an applicant's profile is open to the employer, not to other job seekers", async () => {
  for (const [table, column] of [["profiles", "id"], ["job_seeker_profiles", "profile_id"], ["job_seeker_skills", "profile_id"]] as const) {
    expect(await count(owner, table, column, applicant.id)).toBe(1);
    expect(await count(applicant, table, column, applicant.id)).toBe(1);
    expect(await count(stranger, table, column, applicant.id)).toBe(0);
  }
});

test("a skill someone added is seen by them and employers, not by other job seekers", async () => {
  expect(await count(applicant, "skills", "id", customSkill)).toBe(1);
  expect(await count(owner, "skills", "id", customSkill)).toBe(1);
  expect(await count(stranger, "skills", "id", customSkill)).toBe(0);
});

test("two people in a conversation see each other, until one blocks", async () => {
  const [a, b] = [applicant.id, other.id].sort();
  const { error } = await admin.from("message_threads").insert({ participant_a_id: a, participant_b_id: b });
  if (error) throw error;
  expect(await count(other, "profiles", "id", applicant.id)).toBe(1);
  await applicant.client.from("user_blocks").insert({ blocker_id: applicant.id, blocked_id: other.id });
  expect(await count(other, "profiles", "id", applicant.id)).toBe(0);
});

test("a demo company's job stays hidden, except to a demo viewer or someone who applied", async () => {
  await admin.from("profiles").update({ is_demo: true }).eq("id", owner.id);
  try {
    expect(await count(stranger, "jobs", "id", job)).toBe(0);
    expect(await count(applicant, "jobs", "id", job)).toBe(1);
    await admin.from("profiles").update({ is_demo: true }).eq("id", stranger.id);
    expect(await count(stranger, "jobs", "id", job)).toBe(1);
  } finally {
    await admin.from("profiles").update({ is_demo: false }).in("id", [owner.id, stranger.id]);
  }
});
