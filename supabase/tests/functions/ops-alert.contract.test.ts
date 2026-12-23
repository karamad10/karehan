import { call, describeStack, mock, service, standardContract, SERVICE_KEY } from "./contract";

jest.setTimeout(90_000);

const run = (mode?: string) => call("ops-alert", { token: SERVICE_KEY, body: mode ? { mode } : {} });
const clear = async () => {
  await service.from("ops_alert_state").delete().neq("name", "");
  await service.from("ops_events").delete().gte("id", 0);
  await mock.reset();
};

const lastRan = (minutesAgo: number) =>
  service.from("ops_alert_runs").upsert({ id: true, last_run_at: new Date(Date.now() - minutesAgo * 60_000).toISOString() });

/** Emails about the website only: a late error from another test may raise its own, correct, alert. */
const websiteEmails = async () => (await mock.requests("resend")).filter((r) => r.body.text.includes("Website home"));

/** The 10-minute production check, called by pg_cron. */
describeStack("ops-alert", () => {
  standardContract("ops-alert", "service");
  let monitorId = "";
  beforeAll(async () => {
    // The account in scripts/e2e.sh (MONITOR_EMAIL). Left over from a stopped run: start again.
    const email = "monitor@talentsouq.test";
    const { data: old } = await service.from("profiles").select("id").eq("email", email).maybeSingle();
    if (old) await service.auth.admin.deleteUser(old.id);
    const { data, error } = await service.auth.admin.createUser({
      email, password: "TestData!2026", email_confirm: true, user_metadata: { role: "job_seeker", full_name: "Monitor" },
    });
    if (error) throw error;
    monitorId = data.user.id;
    await service.from("profiles").update({ is_demo: true }).eq("id", monitorId);
  });
  beforeEach(clear);
  afterAll(async () => {
    await clear();
    await service.auth.admin.deleteUser(monitorId);
    await service.from("ops_alert_runs").delete().eq("id", true);
  });

  test("a website outage alerts once after two failed runs, then reports the recovery", async () => {
    await mock.fail("site", 404);
    expect((await run()).status).toBe(200);
    expect(await websiteEmails()).toHaveLength(0);

    await run();
    const alert = (await websiteEmails())[0];
    expect(alert.body.text).toContain("Website home");
    expect(alert.body.to).toEqual(["alerts@talentsouq.test"]);
    expect((await mock.requests("ntfy"))[0].body).toMatchObject({ topic: "e2e-topic", priority: 4 });

    await run();
    expect(await websiteEmails()).toHaveLength(1);

    await mock.reset();
    await run();
    expect((await websiteEmails())[0].body.text).toContain("Website home is working again");
    const { data } = await service.from("ops_alert_state").select("name").like("name", "Website%");
    expect(data).toEqual([]);
  });

  test("an alert that reached no one is tried again", async () => {
    await mock.fail("site", 404);
    await run();
    await mock.fail("resend", 500);
    await mock.fail("ntfy", 500);
    expect((await run()).status).toBe(502);
    const { data } = await service.from("ops_alert_state").select("alerted").eq("name", "Website home").single();
    expect(data!.alerted).toBe(false);
  });

  test("the monitor account signs in and loads jobs; a sign-in that stops working is reported", async () => {
    const name = "Sign-in, jobs and profile";
    const check = async () => (await run()).body.checks.find((c: { name: string }) => c.name === name);
    expect(await check()).toEqual({ name, ok: true });

    await service.auth.admin.updateUserById(monitorId, { password: "Something-else-2026" });
    expect(await check()).toEqual({ name, ok: false });
    const { data } = await service.from("ops_alert_state").select("detail").eq("name", name).single();
    expect(data!.detail).toContain("Sign-in failed");
  });

  test("one function error alerts on the first run, even with another problem open", async () => {
    await service.from("ops_alert_state")
      .insert({ name: "Email bounces", fails: 3, alerted: true, since: new Date().toISOString(), detail: "5" });
    await service.from("ops_events").insert({ source: "contract-test", message: "boom" });
    await run();
    const texts = (await mock.requests("resend")).map((r) => r.body.text).join("\n");
    expect(texts).toContain("contract-test (1)");
  });

  test("the daily summary isn't green when the check has stopped", async () => {
    await lastRan(60);
    await run("daily");
    expect((await mock.requests("resend"))[0].body.subject).toContain("1 problem");
  });

  test("the daily summary is an email only", async () => {
    await lastRan(5);
    expect((await run("daily")).status).toBe(200);
    expect((await mock.requests("resend"))[0].body.subject).toContain("all green");
    expect(await mock.requests("ntfy")).toHaveLength(0);
  });

  test("ops-health says so when this check has stopped", async () => {
    const health = () => call("ops-health", { headers: { "x-monitor-secret": process.env.E2E_MONITOR_SECRET ?? "" } });
    await run();
    expect((await health()).body.problems.join(" ")).not.toContain("ops-alert");
    await service.from("ops_alert_runs").update({ last_run_at: new Date(Date.now() - 3600_000).toISOString() }).eq("id", true);
    expect((await health()).body.problems.join(" ")).toContain("ops-alert");
  });
});
