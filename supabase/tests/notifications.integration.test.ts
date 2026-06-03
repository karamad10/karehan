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
  // local stack auto-confirms when email confirmations are disabled in config
  await client.auth.signInWithPassword({ email, password: "Sup3rSecret" });
  const { data } = await client.auth.getUser();
  return { client, id: data.user!.id };
}

async function postJob(emp: Awaited<ReturnType<typeof makeUser>>) {
  const { data, error } = await emp.client
    .from("jobs")
    .insert({
      employer_id: emp.id,
      title: "Dev",
      employment_type: "full_time",
      location_mode: "remote",
      description: "x",
      application_deadline: "2999-01-01",
      status: "active",
    })
    .select("id")
    .single();
  if (error) throw error;
  return data!.id as string;
}

it("apply notifies the employer; status change notifies the seeker; notifications are owner-only", async () => {
  const a = await makeUser("employer");
  const s = await makeUser("job_seeker");
  const other = await makeUser("job_seeker");

  const jobId = await postJob(a);

  // seeker_id references job_seeker_profiles(profile_id) which is auto-created on signup
  const { error: applyErr } = await s.client
    .from("applications")
    .insert({ job_id: jobId, seeker_id: s.id });
  expect(applyErr).toBeNull();

  // Trigger: AFTER INSERT on applications → notify_application_received → employer gets notification
  const { data: empNotifs } = await a.client
    .from("notifications")
    .select("type, data")
    .eq("user_id", a.id);
  expect(
    empNotifs!.some(
      (n: any) => n.type === "application_received" && n.data.jobId === jobId
    )
  ).toBe(true);

  // Employer fetches the application id to update status
  const { data: app } = await a.client
    .from("applications")
    .select("id")
    .eq("job_id", jobId)
    .single();
  expect(app).not.toBeNull();

  // Trigger: AFTER UPDATE on applications (status change) → notify_status_update → seeker gets notification
  const { error: updErr } = await a.client
    .from("applications")
    .update({ status: "shortlisted" })
    .eq("id", app!.id);
  expect(updErr).toBeNull();

  const { data: seekerNotifs } = await s.client
    .from("notifications")
    .select("type")
    .eq("user_id", s.id);
  expect(seekerNotifs!.some((n: any) => n.type === "status_update")).toBe(true);

  // RLS: another seeker cannot read s's notifications
  const { data: leak } = await other.client
    .from("notifications")
    .select("id")
    .eq("user_id", s.id);
  expect(leak ?? []).toEqual([]);
});

it("push_tokens + preferences are owner-only", async () => {
  const a = await makeUser("job_seeker");
  const b = await makeUser("job_seeker");

  // a inserts their own push token
  const { error: tokenErr } = await a.client.from("push_tokens").insert({
    token: "ExponentPushToken[" + rnd() + "]",
    user_id: a.id,
    platform: "ios",
  });
  expect(tokenErr).toBeNull();

  // b cannot see a's push token
  const { data: bSees } = await b.client
    .from("push_tokens")
    .select("token")
    .eq("user_id", a.id);
  expect(bSees ?? []).toEqual([]);

  // a upserts their own notification preferences
  const { error: prefErr } = await a.client
    .from("notification_preferences")
    .upsert({ user_id: a.id, push_enabled: false });
  expect(prefErr).toBeNull();

  // b cannot see a's preferences
  const { data: bPrefs } = await b.client
    .from("notification_preferences")
    .select("user_id")
    .eq("user_id", a.id);
  expect(bPrefs ?? []).toEqual([]);
});
