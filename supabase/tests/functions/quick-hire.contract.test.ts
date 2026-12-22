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

  rateLimitContract("quick-hire", async () => {
    const u = await user("employer");
    return { key: u.id, send: () => call("quick-hire", { token: u.token, body: { role: "Developer" } }), cleanup: () => dropUsers(u) };
  }, 10);
});
