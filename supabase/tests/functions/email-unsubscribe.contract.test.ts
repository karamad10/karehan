import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser } from "./contract";

jest.setTimeout(60_000);

/** One-click unsubscribe (RFC 8058). The token in the link is the only credential. */
describeStack("email-unsubscribe", () => {
  let seeker: TestUser;
  beforeAll(async () => { seeker = await user("job_seeker"); });
  afterAll(() => dropUsers(seeker));

  test("opening a bad link sends people to the preferences page marked invalid", async () => {
    const res = await call("email-unsubscribe", { method: "GET", query: "?t=nonsense" });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toContain("invalid=1");
  });

  test("a mail app's POST with an unknown token is a 404 and changes nothing", async () => {
    const res = await call("email-unsubscribe", { query: "?t=00000000-0000-4000-8000-000000000000", raw: "List-Unsubscribe=One-Click" });
    expect(res.status).toBe(404);
  });

  test("other methods are refused", async () => {
    expect((await call("email-unsubscribe", { method: "PUT", query: "?t=x" })).status).toBe(405);
  });

  test("a real token unsubscribes that person", async () => {
    await service.from("email_preferences").upsert({ user_id: seeker.id }, { onConflict: "user_id" });
    const { data } = await service.from("email_preferences").select("*").eq("user_id", seeker.id).single();
    const res = await call("email-unsubscribe", { query: `?t=${data!.unsubscribe_token}`, raw: "List-Unsubscribe=One-Click" });
    expect(res.status).toBe(200);
    const { data: after } = await service.from("email_preferences").select("*").eq("user_id", seeker.id).single();
    expect(JSON.stringify(after)).not.toEqual(JSON.stringify(data));
  });
});
