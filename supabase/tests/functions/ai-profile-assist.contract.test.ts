import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser, rateLimitContract } from "./contract";

jest.setTimeout(60_000);

/** Drafts a CV summary or bio for the signed-in user (Claude). */
describeStack("ai-profile-assist", () => {
  standardContract("ai-profile-assist", "user");

  let seeker: TestUser;
  beforeAll(async () => { seeker = await user("job_seeker"); });
  afterAll(() => dropUsers(seeker));
  beforeEach(() => mock.reset());

  test("an unknown action is a 400", async () => {
    expect((await call("ai-profile-assist", { token: seeker.token, body: { action: "poem" } })).status).toBe(400);
  });

  test("a bio draft comes back", async () => {
    const res = await call("ai-profile-assist", { token: seeker.token, body: { action: "bio" } });
    expect(res.status).toBe(200);
  });

  test("a suspended account is refused, though its token hasn't expired", async () => {
    const u = await user("job_seeker");
    await service.from("profiles").update({ status: "suspended" }).eq("id", u.id);
    expect((await call("ai-profile-assist", { token: u.token, body: { action: "bio" } })).status).toBe(401);
    await dropUsers(u);
  });

  rateLimitContract("ai-profile-assist", async () => {
    const u = await user("job_seeker");
    return { key: u.id, send: () => call("ai-profile-assist", { token: u.token, body: { action: "bio" } }), cleanup: () => dropUsers(u) };
  }, 30);
});
