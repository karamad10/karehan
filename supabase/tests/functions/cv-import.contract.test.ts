import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser } from "./contract";

jest.setTimeout(60_000);

/** Reads the seeker's uploaded CV into their profile (Claude). Seekers only, with consent, rate limited. */
describeStack("cv-import", () => {
  standardContract("cv-import", "user");

  let seeker: TestUser;
  let employer: TestUser;
  beforeAll(async () => { [seeker, employer] = await Promise.all([user("job_seeker"), user("employer")]); });
  afterAll(() => dropUsers(seeker, employer));

  test("an employer is refused", async () => {
    expect((await call("cv-import", { token: employer.token, body: {} })).status).toBe(403);
  });

  test("a seeker without consent or a CV gets a clear 4xx", async () => {
    const res = await call("cv-import", { token: seeker.token, body: {} });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
    expect(typeof res.body.error).toBe("string");
  });

  test("a path outside the seeker's own folder is refused", async () => {
    const res = await call("cv-import", { token: seeker.token, body: { consent: true, path: `${employer.id}/cv.pdf` } });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
  });
});
