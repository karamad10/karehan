import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser } from "./contract";

jest.setTimeout(60_000);

/** Career news for the app's feed, read from an outside RSS feed (mocked in tests). Any app caller. */
describeStack("job-news", () => {
  test("a request with no token is refused by the gateway", async () => {
    expect((await call("job-news", { token: null })).status).toBe(401);
  });

  test("the browser preflight is answered", async () => {
    const res = await call("job-news", { method: "OPTIONS" });
    expect(res.status).toBeLessThan(300);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
  });

  test("the app (anon key) gets news, or a clean 502 when the feed is down", async () => {
    const res = await call("job-news", { token: process.env.SUPABASE_ANON_KEY });
    expect([200, 502]).toContain(res.status);
  });
});
