import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser } from "./contract";

jest.setTimeout(60_000);

/** Moves Basic to Premium. */
describeStack("upgrade-subscription", () => {
  standardContract("upgrade-subscription", "user");

  let seeker: TestUser;
  let employer: TestUser;
  beforeAll(async () => { [seeker, employer] = await Promise.all([user("job_seeker"), user("employer")]); });
  afterAll(() => dropUsers(seeker, employer));

  test("a job seeker (no company) cannot touch billing", async () => {
    expect((await call("upgrade-subscription", { token: seeker.token, body: {} })).status).toBe(403);
  });

  test("an employer with no subscription gets a 400", async () => {
    expect((await call("upgrade-subscription", { token: employer.token, body: { tier: "premium" } })).status).toBe(400);
  });
});
