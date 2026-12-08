// v3 job match emails: the database's own guarantees (docs/v3-daily-job-emails-spec.md).
// Who can read and change preferences, the token-only doors, click logging,
// the email source on applications, and confidential client postings.
import { createClient } from "@supabase/supabase-js";
import { ANON, SERVICE, URL, makeUser, postJob, wsOpts } from "./helpers";

const admin = createClient(URL, SERVICE, wsOpts);
const anon = createClient(URL, ANON, wsOpts);

async function tokenOf(userId: string) {
  const { data, error } = await admin.from("email_preferences").select("unsubscribe_token").eq("user_id", userId).single();
  if (error) throw error;
  return data.unsubscribe_token as string;
}

/** A sent email carrying one job, as the sender records it. */
async function recordSend(userId: string, jobId: string) {
  const { data, error } = await admin
    .from("job_match_email_sends")
    .insert({ user_id: userId, run_date: "2026-12-08", frequency: "daily", job_count: 1, resend_id: `re_${userId}` })
    .select("id")
    .single();
  if (error) throw error;
  const { error: e2 } = await admin.from("job_match_email_jobs").insert({ user_id: userId, job_id: jobId, send_id: data.id });
  if (e2) throw e2;
  return data.id as string;
}

describe("email preferences", () => {
  it("a seeker sets their own; nobody else reads them; the token can't be changed from the app", async () => {
    const s = await makeUser("job_seeker");
    const other = await makeUser("job_seeker");

    expect((await s.client.rpc("set_my_email_prefs", { p_on: true, p_frequency: "weekly" })).error).toBeNull();
    const { data: own } = await s.client.from("email_preferences").select("job_match_email, job_match_frequency").eq("user_id", s.id).single();
    expect(own).toEqual({ job_match_email: true, job_match_frequency: "weekly" });

    const { data: theirs } = await other.client.from("email_preferences").select("user_id").eq("user_id", s.id);
    expect(theirs ?? []).toEqual([]);

    const before = await tokenOf(s.id);
    await s.client.from("email_preferences").update({ unsubscribe_token: "00000000-0000-0000-0000-000000000000" }).eq("user_id", s.id);
    await s.client.from("email_preferences").update({ job_match_email: false }).eq("user_id", s.id);
    expect(await tokenOf(s.id)).toBe(before);
    expect((await s.client.from("email_preferences").select("job_match_email").eq("user_id", s.id).single()).data!.job_match_email).toBe(true);

    expect((await s.client.rpc("set_my_email_prefs", { p_on: true, p_frequency: "hourly" })).error).not.toBeNull();
    expect((await anon.rpc("set_my_email_prefs", { p_on: false, p_frequency: "daily" })).error).not.toBeNull();
  });

  it("turning off records when; turning back on clears it", async () => {
    const s = await makeUser("job_seeker");
    await s.client.rpc("set_my_email_prefs", { p_on: false, p_frequency: "daily" });
    const off = await admin.from("email_preferences").select("unsubscribed_at").eq("user_id", s.id).single();
    expect(off.data!.unsubscribed_at).not.toBeNull();
    await s.client.rpc("set_my_email_prefs", { p_on: true, p_frequency: "daily" });
    const on = await admin.from("email_preferences").select("unsubscribed_at").eq("user_id", s.id).single();
    expect(on.data!.unsubscribed_at).toBeNull();
  });

  it("the token alone (signed out) reads and changes them; a wrong token does nothing", async () => {
    const s = await makeUser("job_seeker");
    await s.client.rpc("set_my_email_prefs", { p_on: true, p_frequency: "daily" });
    const token = await tokenOf(s.id);

    const read = await anon.rpc("email_prefs_by_token", { p_token: token });
    expect(read.error).toBeNull();
    expect(JSON.stringify(read.data)).toContain("daily");

    expect((await anon.rpc("email_prefs_set_by_token", { p_token: token, p_on: true, p_frequency: "weekly" })).data).toBe(true);
    expect((await anon.rpc("email_prefs_set_by_token", { p_token: token, p_on: false })).data).toBe(true);
    const row = await admin.from("email_preferences").select("job_match_email, job_match_frequency").eq("user_id", s.id).single();
    expect(row.data).toEqual({ job_match_email: false, job_match_frequency: "weekly" });

    const wrong = "11111111-1111-1111-1111-111111111111";
    expect((await anon.rpc("email_prefs_set_by_token", { p_token: wrong, p_on: true })).data).toBe(false);
    const nothing = await anon.rpc("email_prefs_by_token", { p_token: wrong });
    expect(nothing.data == null || (Array.isArray(nothing.data) && nothing.data.length === 0)).toBe(true);
    expect((await anon.rpc("email_prefs_set_by_token", { p_token: token, p_on: true, p_frequency: "hourly" })).error).not.toBeNull();
  });
});

describe("sign-up choice and country list (team answers)", () => {
  const signUp = async (meta: Record<string, unknown>) => {
    const { data, error } = await admin.auth.admin.createUser({
      email: `${Math.random().toString(36).slice(2)}@example.com`,
      password: "Sup3rSecret",
      email_confirm: true,
      user_metadata: meta,
    });
    if (error) throw error;
    return data.user!.id;
  };
  const prefsOf = async (id: string) =>
    (await admin.from("email_preferences").select("job_match_email, unsubscribed_at").eq("user_id", id).maybeSingle()).data;

  it("a seeker who switches the emails off at sign-up starts with them off", async () => {
    const id = await signUp({ role: "job_seeker", job_match_email: false });
    const p = await prefsOf(id);
    expect(p?.job_match_email).toBe(false);
    expect(p?.unsubscribed_at).not.toBeNull();
  });

  it("left on (or not asked), no row is made: the default is on", async () => {
    expect(await prefsOf(await signUp({ role: "job_seeker", job_match_email: true }))).toBeNull();
    expect(await prefsOf(await signUp({ role: "job_seeker" }))).toBeNull();
    expect(await prefsOf(await signUp({ role: "employer", job_match_email: false }))).toBeNull();
  });

  it("signed-in users can read the admin's country list", async () => {
    const s = await makeUser("job_seeker");
    const { data } = await s.client.from("app_settings").select("value").eq("key", "job_match_countries").single();
    expect(Array.isArray(data!.value)).toBe(true);
  });
});

describe("sends, clicks and the email source", () => {
  it("send records are server-only; admin-only RPCs refuse users", async () => {
    const s = await makeUser("job_seeker");
    expect((await s.client.from("job_match_email_sends").select("id")).error).not.toBeNull();
    expect((await anon.from("job_match_email_jobs").select("job_id")).error).not.toBeNull();
    expect((await s.client.rpc("job_match_email_stats", { p_weeks: 8 })).error).not.toBeNull();
    expect((await s.client.rpc("invoke_job_match_email", { p_offset: 0 })).error).not.toBeNull();
    expect((await anon.rpc("invoke_job_match_email", { p_offset: 0 })).error).not.toBeNull();
    expect((await admin.rpc("job_match_email_stats", { p_weeks: 8 })).error).toBeNull();
  });

  it("a click counts for the recipient (or signed out), never for another signed-in user", async () => {
    const emp = await makeUser("employer");
    const s = await makeUser("job_seeker");
    const intruder = await makeUser("job_seeker");
    const jobId = await postJob(emp);
    const sendId = await recordSend(s.id, jobId);
    const clicked = async () =>
      (await admin.from("job_match_email_jobs").select("clicked_at").eq("send_id", sendId).single()).data!.clicked_at;

    expect((await intruder.client.rpc("log_job_match_click", { p_send_id: sendId, p_job_id: jobId })).error).toBeNull();
    expect(await clicked()).toBeNull();

    await s.client.rpc("log_job_match_click", { p_send_id: sendId, p_job_id: jobId });
    const first = await clicked();
    expect(first).not.toBeNull();
    const send = await admin.from("job_match_email_sends").select("first_click_at").eq("id", sendId).single();
    expect(send.data!.first_click_at).not.toBeNull();

    // Signed out (the website) also counts, and never moves the first click.
    await anon.rpc("log_job_match_click", { p_send_id: sendId, p_job_id: jobId });
    expect(await clicked()).toBe(first);
  });

  it("applications keep source 'email' only when that job was emailed to that seeker", async () => {
    const emp = await makeUser("employer");
    const emailed = await makeUser("job_seeker");
    const spoofer = await makeUser("job_seeker");
    const jobId = await postJob(emp);
    await recordSend(emailed.id, jobId);

    const a = await emailed.client.from("applications").insert({ job_id: jobId, seeker_id: emailed.id, source: "email" }).select("id").single();
    expect(a.error).toBeNull();
    const b = await spoofer.client.from("applications").insert({ job_id: jobId, seeker_id: spoofer.id, source: "email" }).select("id").single();
    expect(b.error).toBeNull();

    const rows = await admin.from("applications").select("seeker_id, source").eq("job_id", jobId);
    const bySeeker = Object.fromEntries((rows.data ?? []).map((r) => [r.seeker_id, r.source]));
    expect(bySeeker[emailed.id]).toBe("email");
    expect(bySeeker[spoofer.id]).toBeNull();

    expect((await emailed.client.from("applications").insert({ job_id: await postJob(emp), seeker_id: emailed.id, source: "sms" })).error).not.toBeNull();
  });
});

describe("confidential client postings", () => {
  async function clientOf(orgId: string) {
    const { data, error } = await admin.from("client_companies").insert({ organization_id: orgId, name: "Hidden Client Co" }).select("id").single();
    if (error) throw error;
    return data.id as string;
  }

  it("needs a client of the posting organisation; losing the client clears it", async () => {
    const agency = await makeUser("employer");
    const rival = await makeUser("employer");
    const jobId = await postJob(agency);
    const mine = await clientOf(agency.id);
    const theirs = await clientOf(rival.id);

    // Confidential without a client: nothing to hide, so it stays public.
    await agency.client.from("jobs").update({ is_confidential: true }).eq("id", jobId);
    expect((await admin.from("jobs").select("is_confidential").eq("id", jobId).single()).data!.is_confidential).toBe(false);
    expect((await agency.client.from("jobs").update({ client_company_id: theirs }).eq("id", jobId)).error).not.toBeNull();
    expect((await agency.client.from("jobs").update({ client_company_id: mine, is_confidential: true }).eq("id", jobId)).error).toBeNull();

    // The public board says "confidential" and never names the client.
    const card = await anon.rpc("public_job", { p_id: jobId });
    expect(card.error).toBeNull();
    expect(JSON.stringify(card.data)).toContain('"is_confidential":true');
    expect(JSON.stringify(card.data)).not.toContain("Hidden Client Co");

    expect((await agency.client.from("jobs").update({ client_company_id: null }).eq("id", jobId)).error).toBeNull();
    const after = await admin.from("jobs").select("is_confidential, client_company_id").eq("id", jobId).single();
    expect(after.data).toEqual({ is_confidential: false, client_company_id: null });

    // Deleting the client company itself has the same effect.
    await agency.client.from("jobs").update({ client_company_id: mine, is_confidential: true }).eq("id", jobId);
    expect((await admin.from("client_companies").delete().eq("id", mine)).error).toBeNull();
    const gone = await admin.from("jobs").select("is_confidential, client_company_id").eq("id", jobId).single();
    expect(gone.data).toEqual({ is_confidential: false, client_company_id: null });
  });
});
