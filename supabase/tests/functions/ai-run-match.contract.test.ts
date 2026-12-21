import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser } from "./contract";

jest.setTimeout(60_000);

/** Runs an on-demand AI match for the signed-in user. */
describeStack("ai-run-match", () => {
  standardContract("ai-run-match", "user");

  let seeker: TestUser;
  beforeAll(async () => { seeker = await user("job_seeker"); });
  afterAll(() => dropUsers(seeker));

  test("an unknown audience is a 400", async () => {
    expect((await call("ai-run-match", { token: seeker.token, body: { audience: "aliens" } })).status).toBe(400);
  });

  test("someone who hasn't described what they want is told to set up first", async () => {
    const res = await call("ai-run-match", { token: seeker.token, body: { audience: "seeker" } });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("not_set_up");
  });
});
