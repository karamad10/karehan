import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser } from "./contract";

jest.setTimeout(60_000);

/** The weekly AI match run over everyone who switched matching on. Cron only, service key. */
describeStack("ai-weekly-match", () => {
  standardContract("ai-weekly-match", "service");

  test("a run answers with how many digests it wrote", async () => {
    const res = await call("ai-weekly-match", { token: SERVICE_KEY, body: {} });
    expect(res.status).toBe(200);
    expect(typeof res.body.digests).toBe("number");
  });
});
