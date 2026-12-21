import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser } from "./contract";

jest.setTimeout(60_000);

/** Cancels the company's plan at the end of the period. */
describeStack("cancel-subscription", () => {
  standardContract("cancel-subscription", "user");

  let seeker: TestUser;
  let employer: TestUser;
  beforeAll(async () => { [seeker, employer] = await Promise.all([user("job_seeker"), user("employer")]); });
  afterAll(() => dropUsers(seeker, employer));

  test("a job seeker (no company) cannot touch billing", async () => {
    expect((await call("cancel-subscription", { token: seeker.token, body: {} })).status).toBe(403);
  });

  test("an employer with no subscription gets a 400", async () => {
    expect((await call("cancel-subscription", { token: employer.token, body: {} })).status).toBe(400);
  });
});
