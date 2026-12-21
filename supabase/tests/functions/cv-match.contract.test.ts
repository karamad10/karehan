import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser } from "./contract";

jest.setTimeout(60_000);

/** Ranks live jobs against the seeker's CV. Behind the CV Match switch; seekers only. */
describeStack("cv-match", () => {
  standardContract("cv-match", "user");

  let employer: TestUser;
  let seeker: TestUser;
  beforeAll(async () => { [seeker, employer] = await Promise.all([user("job_seeker"), user("employer")]); });
  afterAll(() => dropUsers(seeker, employer));

  test("an employer is refused (or the feature is off)", async () => {
    expect((await call("cv-match", { token: employer.token, body: { action: "extract" } })).status).toBe(403);
  });

  test("a seeker gets a clear 4xx for a bad action or a missing CV", async () => {
    const res = await call("cv-match", { token: seeker.token, body: { action: "nope" } });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
  });
});
