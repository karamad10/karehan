import { stripeSignature, call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser } from "./contract";

jest.setTimeout(60_000);

/** Stripe events. Authenticated only by Stripe's signature; the JWT check is off for this function. */
describeStack("stripe-webhook", () => {
  const event = JSON.stringify({ id: `evt_contract_${Date.now()}`, object: "event", type: "customer.created", data: { object: {} } });

  test("no signature is refused", async () => {
    expect((await call("stripe-webhook", { raw: event })).status).toBe(400);
  });

  test("a wrong signature is refused", async () => {
    const res = await call("stripe-webhook", { raw: event, headers: { "stripe-signature": stripeSignature(event, "whsec_wrong") } });
    expect(res.status).toBe(400);
  });

  test("a signed event of a type we don't handle is acknowledged", async () => {
    const res = await call("stripe-webhook", { raw: event, headers: { "stripe-signature": stripeSignature(event) } });
    expect(res.status).toBe(200);
  });

  test("a signed body that was changed afterwards is refused", async () => {
    const sig = stripeSignature(event);
    const res = await call("stripe-webhook", { raw: event.replace("customer.created", "invoice.paid"), headers: { "stripe-signature": sig } });
    expect(res.status).toBe(400);
  });
});
