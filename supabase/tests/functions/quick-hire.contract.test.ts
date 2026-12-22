import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser, rateLimitContract } from "./contract";

jest.setTimeout(60_000);

/** Employers describe a role and get ranked candidates. Behind the Quick Hire switch; employers only. */
describeStack("quick-hire", () => {
  standardContract("quick-hire", "user");

  let seeker: TestUser;
  let employer: TestUser;
  beforeAll(async () => { [seeker, employer] = await Promise.all([user("job_seeker"), user("employer")]); });
  afterAll(() => dropUsers(seeker, employer));

  test("a job seeker is refused", async () => {
    expect((await call("quick-hire", { token: seeker.token, body: { role: "Developer" } })).status).toBe(403);
  });

  test("an employer without a role or job gets a 4xx (or the feature is off)", async () => {
    const res = await call("quick-hire", { token: employer.token, body: {} });
    expect([400, 403]).toContain(res.status);
  });

  test("results say who has a CV, without the CV path", async () => {
    const skill = `Falconry ${Date.now()}`;
    const [withCv, without] = [await user("job_seeker"), await user("job_seeker")];
    const { data: before } = await service.from("app_settings").select("value").eq("key", "quick_hire_enabled").single();
    try {
      await service.from("app_settings").update({ value: true }).eq("key", "quick_hire_enabled");
      for (const u of [withCv, without]) await service.from("job_seeker_profiles").update({ headline: skill }).eq("profile_id", u.id);
      await service.from("job_seeker_profiles").update({ cv_url: `${withCv.id}/cv.pdf` }).eq("profile_id", withCv.id);
      const res = await call("quick-hire", { token: employer.token, body: { role: skill } });
      expect(res.status).toBe(200);
      const has = (id: string) => res.body.results.find((r: any) => r.candidate.id === id)?.candidate.hasCv;
      expect([has(withCv.id), has(without.id)]).toEqual([true, false]);
      expect(res.text).not.toContain("cv.pdf");
    } finally {
      await service.from("app_settings").update({ value: before!.value }).eq("key", "quick_hire_enabled");
      await dropUsers(withCv, without);
    }
  });

  rateLimitContract("quick-hire", async () => {
    const u = await user("employer");
    return { key: u.id, send: () => call("quick-hire", { token: u.token, body: { role: "Developer" } }), cleanup: () => dropUsers(u) };
  }, 10);
});
