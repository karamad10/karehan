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

  /** What Stripe sends when a package is bought, changed or switched between monthly and yearly. */
  async function subscriptionEvent(employerId: string, price: string) {
    const start = Math.floor(Date.now() / 1000) - 60;
    const days = price.endsWith("yearly") ? 365 : 30;
    const raw = JSON.stringify({
      id: `evt_pkg_${price}_${Date.now()}`, object: "event", type: "customer.subscription.updated",
      data: { object: {
        id: "sub_pkg", object: "subscription", customer: `cus_${employerId}`, status: "active", start_date: start,
        current_period_start: start, current_period_end: start + days * 86_400, cancel_at_period_end: false,
        metadata: { employer_id: employerId }, items: { data: [{ id: "si_1", price: { id: price } }] },
      } },
    });
    expect((await call("stripe-webhook", { raw, headers: { "stripe-signature": stripeSignature(raw) } })).status).toBe(200);
    const { data } = await service.from("subscriptions").select("plan, billing_mode, billing_cycle, term_end").eq("employer_id", employerId).single();
    return data!;
  }

  test("a paid package gives its plan and limits; monthly has no term, yearly does", async () => {
    const e = await user("employer");
    try {
      expect(await subscriptionEvent(e.id, "price_e2e_professional_yearly")).toMatchObject({ plan: "professional", billing_mode: "upfront", billing_cycle: "yearly", term_end: expect.any(String) });
      // Back to monthly: the old year must not stick to the account.
      expect(await subscriptionEvent(e.id, "price_e2e_starter_monthly")).toEqual({ plan: "starter", billing_mode: null, billing_cycle: "monthly", term_end: null });
      const { data: credits } = await service.from("employer_credits").select("credit_type, total").eq("employer_id", e.id);
      const total = (type: string) => credits!.find((c) => c.credit_type === type)?.total;
      expect(total("ai")).toBe(25);
      expect(total("cv_summary")).toBe(30);
      expect(total("job")).toBeNull();
    } finally { await dropUsers(e); }
  });
});
