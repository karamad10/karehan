import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser, rateLimitContract } from "./contract";

jest.setTimeout(60_000);

/** Sends a push for one notification row. Called by the notifications trigger with the service key only. */
describeStack("send-push", () => {
  standardContract("send-push", "service");

  let seeker: TestUser;
  beforeAll(async () => { seeker = await user("job_seeker"); });
  afterAll(() => dropUsers(seeker));
  beforeEach(() => mock.reset());

  test("a body without a notification is a 400", async () => {
    expect((await call("send-push", { token: SERVICE_KEY, body: {} })).status).toBe(400);
  });

  test("a user with a device token gets the push through Expo", async () => {
    const token = `ExponentPushToken[contract-${Date.now()}]`;
    await service.from("push_tokens").insert({ user_id: seeker.id, token });
    const res = await call("send-push", { token: SERVICE_KEY, body: { notification: { user_id: seeker.id, title: "Hi", body: "There" } } });
    expect(res.status).toBe(200);
    const pushes = await mock.requests("expoPush");
    expect(JSON.stringify(pushes.map((p) => p.body))).toContain(token);
  });

  test("a user with no device is fine and nothing is sent", async () => {
    const other = await user("job_seeker");
    const res = await call("send-push", { token: SERVICE_KEY, body: { notification: { user_id: other.id, title: "Hi", body: "There" } } });
    expect(res.status).toBe(200);
    expect(await mock.requests("expoPush")).toHaveLength(0);
    await dropUsers(other);
  });

  rateLimitContract("send-push", async () => {
    const u = await user("job_seeker");
    return { key: u.id, send: () => call("send-push", { token: SERVICE_KEY, body: { notification: { user_id: u.id, title: "Hi", body: "There" } } }), cleanup: () => dropUsers(u) };
  }, 60);
});
