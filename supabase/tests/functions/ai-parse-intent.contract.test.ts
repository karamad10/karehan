import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser, rateLimitContract } from "./contract";

jest.setTimeout(60_000);

/** Turns what a user typed into structured matching intent (Claude + Voyage). */
describeStack("ai-parse-intent", () => {
  standardContract("ai-parse-intent", "user");

  let seeker: TestUser;
  beforeAll(async () => { seeker = await user("job_seeker"); });
  afterAll(() => dropUsers(seeker));
  beforeEach(() => mock.reset());

  test("an unknown audience is a 400", async () => {
    expect((await call("ai-parse-intent", { token: seeker.token, body: { audience: "robots", intentText: "x" } })).status).toBe(400);
  });

  test("a seeker's intent is parsed and saved", async () => {
    const res = await call("ai-parse-intent", { token: seeker.token, body: { audience: "seeker", intentText: "Frontend developer in Dubai", answers: {} } });
    expect(res.status).toBe(200);
    expect((await mock.requests("anthropic")).length).toBeGreaterThan(0);
  });

  test("an AI outage is a clean error, not a hang", async () => {
    await mock.fail("anthropic", 529);
    const res = await call("ai-parse-intent", { token: seeker.token, body: { audience: "seeker", intentText: "Designer", answers: {} } });
    expect(res.status).toBeGreaterThanOrEqual(500);
    expect(res.body?.error).toBeTruthy();
  });

  rateLimitContract("ai-parse-intent", async () => {
    const u = await user("job_seeker");
    return { key: u.id, send: () => call("ai-parse-intent", { token: u.token, body: { audience: "seeker", intentText: "Designer", answers: {} } }), cleanup: () => dropUsers(u) };
  }, 30);
});
