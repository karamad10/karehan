import { svixHeaders, call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser } from "./contract";

jest.setTimeout(60_000);

/** Resend delivery events (bounces, complaints). Authenticated only by the Svix signature. */
describeStack("resend-webhook", () => {
  const body = JSON.stringify({ type: "email.delivered", created_at: new Date().toISOString(), data: { email_id: "contract", to: ["x@talentsouq.test"] } });

  test("only POST is accepted", async () => {
    expect((await call("resend-webhook", { method: "GET" })).status).toBe(405);
  });

  test("no or wrong signature is refused", async () => {
    expect((await call("resend-webhook", { raw: body })).status).toBe(401);
    expect((await call("resend-webhook", { raw: body, headers: svixHeaders(body, "whsec_" + Buffer.from("wrong").toString("base64")) })).status).toBe(401);
  });

  test("a signed but broken body is a 400", async () => {
    const raw = "{not json";
    expect((await call("resend-webhook", { raw, headers: svixHeaders(raw) })).status).toBe(400);
  });

  test("a signed event is accepted", async () => {
    expect((await call("resend-webhook", { raw: body, headers: svixHeaders(body) })).status).toBe(200);
  });
});
