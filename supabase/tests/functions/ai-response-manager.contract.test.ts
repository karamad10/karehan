import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser, rateLimitContract } from "./contract";

jest.setTimeout(60_000);

/** Drafts and sends employer replies to candidates; the applications trigger uses a shared secret for acknowledgements. */
describeStack("ai-response-manager", () => {
  standardContract("ai-response-manager", "user");

  let seeker: TestUser;
  beforeAll(async () => { seeker = await user("job_seeker"); });
  afterAll(() => dropUsers(seeker));

  test("someone outside any company is refused", async () => {
    expect((await call("ai-response-manager", { token: seeker.token, body: { action: "draft", threadId: "x" } })).status).toBe(403);
  });

  test("a wrong acknowledgement secret doesn't act as the trigger", async () => {
    const res = await call("ai-response-manager", { token: null, headers: { "x-ai-ack-secret": "guess" }, body: { action: "acknowledge" } });
    expect(res.status).toBe(401);
  });

  rateLimitContract("ai-response-manager", async () => {
    const u = await user("job_seeker");
    return { key: u.id, send: () => call("ai-response-manager", { token: u.token, body: { action: "draft", threadId: "x" } }), cleanup: () => dropUsers(u) };
  }, 30);
});
