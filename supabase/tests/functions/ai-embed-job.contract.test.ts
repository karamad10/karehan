import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser } from "./contract";

jest.setTimeout(60_000);

/** Embeds a job for AI matching (Voyage). Called by the jobs trigger with the service key only. */
describeStack("ai-embed-job", () => {
  standardContract("ai-embed-job", "service");

  beforeEach(() => mock.reset());

  test("a body with no job id or backfill flag is a 400", async () => {
    expect((await call("ai-embed-job", { token: SERVICE_KEY, body: {} })).status).toBe(400);
  });

  test("a real job is embedded through Voyage", async () => {
    const { data } = await service.from("jobs").select("id").eq("status", "active").limit(1).single();
    const res = await call("ai-embed-job", { token: SERVICE_KEY, body: { jobId: data!.id } });
    expect(res.status).toBe(200);
    expect((await mock.requests("voyage")).length).toBeGreaterThan(0);
  });
});
