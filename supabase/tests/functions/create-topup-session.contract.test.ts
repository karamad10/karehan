import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser, rateLimitContract } from "./contract";

jest.setTimeout(60_000);

/** Buys a credit top-up pack. Needs an active subscription. */
describeStack("create-topup-session", () => {
  standardContract("create-topup-session", "user");

  let seeker: TestUser;
  let employer: TestUser;
  beforeAll(async () => { [seeker, employer] = await Promise.all([user("job_seeker"), user("employer")]); });
  afterAll(() => dropUsers(seeker, employer));

  test("a job seeker (no company) cannot touch billing", async () => {
    expect((await call("create-topup-session", { token: seeker.token, body: {} })).status).toBe(403);
  });

  test("an unknown pack is a 400", async () => {
    expect((await call("create-topup-session", { token: employer.token, body: { pack: "gold-bars" } })).status).toBe(400);
  });

  test("a real pack without a subscription is refused with 409", async () => {
    const res = await call("create-topup-session", { token: employer.token, body: { pack: "search_25" } });
    expect(res.status).toBe(409);
  });

  rateLimitContract("create-topup-session", async () => {
    const u = await user("employer");
    return { key: u.id, send: () => call("create-topup-session", { token: u.token, body: { pack: "search_25" } }), cleanup: () => dropUsers(u) };
  }, 10);
});
