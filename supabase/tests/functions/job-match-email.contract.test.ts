import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser } from "./contract";

jest.setTimeout(60_000);

/** Daily job-match emails. Cron or admin preview, service key only. */
describeStack("job-match-email", () => {
  standardContract("job-match-email", "service");

  beforeEach(() => mock.reset());

  test("a preview for nobody sends nothing", async () => {
    const res = await call("job-match-email", { token: SERVICE_KEY, body: { preview: true, onlyUserIds: [] } });
    expect(res.status).toBe(200);
    expect(await mock.requests("resend")).toHaveLength(0);
  });
});
