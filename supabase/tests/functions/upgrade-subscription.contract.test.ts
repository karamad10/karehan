import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser } from "./contract";
import { baseJob } from "../helpers";

jest.setTimeout(60_000);

/** Moves a company to another package. */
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
    expect((await call("upgrade-subscription", { token: employer.token, body: { tier: "business" } })).status).toBe(400);
  });

  test("a smaller package is refused while the company has more active vacancies than it includes", async () => {
    const e = await user("employer");
    try {
      await service.from("subscriptions").upsert({
        employer_id: e.id, plan: "professional", status: "active", billing_mode: null, stripe_subscription_id: "sub_contract",
      });
      for (let i = 0; i < 4; i++) expect((await service.from("jobs").insert(baseJob(e.id))).error).toBeNull();
      const down = await call("upgrade-subscription", { token: e.token, body: { tier: "starter" } });
      expect(down.status).toBe(409);
      expect(down.text).toMatch(/3 active vacancies/);
    } finally { await dropUsers(e); }
  });
});
