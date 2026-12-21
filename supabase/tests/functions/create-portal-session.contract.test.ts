import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser } from "./contract";

jest.setTimeout(60_000);

/** Opens the Stripe billing portal. Only members who may manage billing. */
describeStack("create-portal-session", () => {
  standardContract("create-portal-session", "user");

  let seeker: TestUser;
  let employer: TestUser;
  beforeAll(async () => { [seeker, employer] = await Promise.all([user("job_seeker"), user("employer")]); });
  afterAll(() => dropUsers(seeker, employer));

  test("a job seeker (no company) cannot touch billing", async () => {
    expect((await call("create-portal-session", { token: seeker.token, body: {} })).status).toBe(403);
  });

  test("an employer with no billing profile yet gets a 400", async () => {
    expect((await call("create-portal-session", { token: employer.token, body: {} })).status).toBe(400);
  });
});
