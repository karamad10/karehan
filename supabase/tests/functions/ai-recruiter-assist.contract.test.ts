import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser, rateLimitContract } from "./contract";

jest.setTimeout(60_000);

/** AI tools for employers (job drafts, applicant summaries). Charges AI credits as the caller. */
describeStack("ai-recruiter-assist", () => {
  standardContract("ai-recruiter-assist", "user");

  let seeker: TestUser;
  let employer: TestUser;
  beforeAll(async () => { [seeker, employer] = await Promise.all([user("job_seeker"), user("employer")]); });
  afterAll(() => dropUsers(seeker, employer));

  test("an unknown action is a 400", async () => {
    expect((await call("ai-recruiter-assist", { token: employer.token, body: { action: "nope" } })).status).toBe(400);
  });

  test("a job seeker cannot spend employer AI credits", async () => {
    const res = await call("ai-recruiter-assist", { token: seeker.token, body: { action: "job_description", title: "Dev" } });
    expect([402, 403]).toContain(res.status);
  });

  test("an employer can't summarise an application from another company", async () => {
    const res = await call("ai-recruiter-assist", { token: employer.token, body: { action: "summarize_applicant", applicationId: "00000000-0000-4000-8000-000000000000" } });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
  });

  rateLimitContract("ai-recruiter-assist", async () => {
    const u = await user("employer");
    return { key: u.id, send: () => call("ai-recruiter-assist", { token: u.token, body: { action: "job_description", title: "Dev" } }), cleanup: () => dropUsers(u) };
  }, 30);
});
