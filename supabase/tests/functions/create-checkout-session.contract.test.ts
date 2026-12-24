import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser, rateLimitContract } from "./contract";

jest.setTimeout(60_000);

/** Starts a Stripe Checkout for a plan. Only members who may manage billing. */
describeStack("create-checkout-session", () => {
  standardContract("create-checkout-session", "user");

  let seeker: TestUser;
  let employer: TestUser;
  beforeAll(async () => { [seeker, employer] = await Promise.all([user("job_seeker"), user("employer")]); });
  afterAll(() => dropUsers(seeker, employer));

  test("a job seeker (no company) cannot touch billing", async () => {
    expect((await call("create-checkout-session", { token: seeker.token, body: {} })).status).toBe(403);
  });

  test("an unknown plan is a 400", async () => {
    expect((await call("create-checkout-session", { token: employer.token, body: { tier: "platinum", mode: "monthly" } })).status).toBe(400);
  });

  test("the retired plans can no longer be bought", async () => {
    for (const tier of ["basic", "premium"]) {
      expect((await call("create-checkout-session", { token: employer.token, body: { tier, mode: "upfront" } })).status).toBe(400);
    }
  });

  test("a company can start a checkout for each package, monthly and yearly", async () => {
    for (const tier of ["starter", "professional", "business"]) {
      for (const mode of ["installments", "upfront"]) {
        const res = await call("create-checkout-session", { token: employer.token, body: { tier, mode } });
        expect(`${res.status} ${res.text}`).toMatch(/^200 /);
      }
    }
  });

  test("a company whose payment failed is sent to its payment method, not to a second subscription", async () => {
    const e = await user("employer");
    try {
      for (const status of ["past_due", "unpaid", "paused"]) {
        const { error } = await service.from("subscriptions").upsert({ employer_id: e.id, status, stripe_customer_id: `cus_${e.id}`, stripe_subscription_id: "sub_old" });
        expect(error).toBeNull();
        const res = await call("create-checkout-session", { token: e.token, body: { tier: "starter", mode: "installments" } });
        expect(res.status).toBe(409);
        expect(res.text).toContain("payment method");
      }
    } finally { await dropUsers(e); }
  });

  rateLimitContract("create-checkout-session", async () => {
    const u = await user("employer");
    return { key: u.id, send: () => call("create-checkout-session", { token: u.token, body: { tier: "pro", mode: "monthly" } }), cleanup: () => dropUsers(u) };
  }, 10);
});
