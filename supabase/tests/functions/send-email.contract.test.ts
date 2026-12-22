import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser, rateLimitContract } from "./contract";

jest.setTimeout(60_000);

/** Sends one email through Resend. Called by database triggers with the service key only. */
describeStack("send-email", () => {
  standardContract("send-email", "service");

  beforeEach(() => mock.reset());

  test("missing fields are a 400 and nothing is sent", async () => {
    expect((await call("send-email", { token: SERVICE_KEY, body: { to: "a@talentsouq.test" } })).status).toBe(400);
    expect(await mock.requests("resend")).toHaveLength(0);
  });

  test("a complete email is sent through Resend", async () => {
    const to = `contract-${Date.now()}@talentsouq.test`;
    const res = await call("send-email", { token: SERVICE_KEY, body: { to, subject: "Hi", html: "<p>Hi</p>" } });
    expect(res.status).toBe(200);
    const sent = await mock.requests("resend");
    expect(sent).toHaveLength(1);
    expect(sent[0].body.to).toBe(to);
  });

  test("a Resend outage is reported as 502, not a crash", async () => {
    await mock.fail("resend", 500);
    const res = await call("send-email", { token: SERVICE_KEY, body: { to: "x@talentsouq.test", subject: "Hi", html: "<p>Hi</p>" } });
    expect(res.status).toBe(502);
  });

  rateLimitContract("send-email", async () => {
    const to = `flood-${Date.now()}@talentsouq.test`;
    return { key: to, send: () => call("send-email", { token: SERVICE_KEY, body: { to, subject: "Hi", html: "<p>Hi</p>" } }) };
  }, 20);
});
