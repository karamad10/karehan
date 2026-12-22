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

  test("a signed bounce is logged for the monitor, without the address", async () => {
    const id = `contract-bounce-${Date.now()}`;
    const bounce = JSON.stringify({ type: "email.bounced", created_at: new Date().toISOString(), data: { email_id: id, to: ["x@talentsouq.test"] } });
    expect((await call("resend-webhook", { raw: bounce, headers: svixHeaders(bounce) })).status).toBe(200);
    const { data } = await service.from("ops_events").select("*").eq("source", "resend").contains("detail", { email_id: id });
    expect(data).toHaveLength(1);
    expect(data![0]).toMatchObject({ level: "warn", message: "email.bounced" });
    expect(JSON.stringify(data![0])).not.toContain("talentsouq.test");
    await service.from("ops_events").delete().eq("id", data![0].id);
  });
});
