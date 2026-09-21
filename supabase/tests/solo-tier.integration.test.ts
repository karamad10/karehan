import { createClient } from "@supabase/supabase-js";
import ws from "ws";
import { URL, SERVICE, makeUser, baseJob, rnd } from "./helpers";

/**
 * The independent-recruiter tier
 * (docs/specs/freelance-recruiter-subscription.md).
 *
 * The tier is an employer account with one member and a different plan, so
 * almost everything about it is enforced by data rather than by new code.
 * These tests pin the parts where that could quietly stop being true.
 */

const service = () =>
  createClient(URL, SERVICE, {
    realtime: { transport: ws as unknown as typeof WebSocket },
  });

type Plan = "free" | "basic" | "premium" | "solo_starter" | "solo_growth" | "solo_pro";

async function setPlan(employerId: string, plan: Plan) {
  const now = new Date();
  const solo = plan.startsWith("solo_");
  await service().from("subscriptions").upsert({
    employer_id: employerId,
    plan,
    status: plan === "free" ? "free" : "active",
    // A solo plan is monthly and carries no 12-month term, which is exactly
    // what the webhook writes for one.
    billing_mode: plan === "free" || solo ? null : "upfront",
    term_start: plan === "free" || solo ? null : new Date(now.getTime() - 30 * 864e5).toISOString(),
    term_end: plan === "free" || solo ? null : new Date(now.getTime() + 335 * 864e5).toISOString(),
  });
  await service().rpc("sync_employer_credits_for", { p_employer: employerId });
}

async function makeSeeker() {
  const s = await makeUser("job_seeker");
  await service()
    .from("job_seeker_profiles")
    .update({ headline: "Engineer", location: "Dubai" })
    .eq("profile_id", s.id);
  return s;
}

async function balance(employerId: string, type: string) {
  const { data } = await service()
    .from("employer_credits")
    .select("used, total, carried, purchased")
    .eq("employer_id", employerId)
    .eq("credit_type", type)
    .single();
  return data!;
}

it("a solo plan cannot post jobs, and is told why", async () => {
  const e = await makeUser("employer");
  await service().from("employer_profiles").update({ account_kind: "individual" }).eq("profile_id", e.id);
  await setPlan(e.id, "solo_growth");

  const { error } = await e.client.from("jobs").insert(baseJob(e.id));
  // Not "your plan allows up to 0 active jobs" — the tier does not include
  // posting at all, and the message has to say so.
  expect(error?.message ?? "").toMatch(/requires a company account/i);
});

it("company plans still post normally", async () => {
  const e = await makeUser("employer");
  await setPlan(e.id, "basic");
  expect((await e.client.from("jobs").insert(baseJob(e.id))).error).toBeNull();
});

/**
 * "Candidate unlocks per month" in the freelance spec, "CV Summary View" in the
 * bundle spec. Charged once per candidate per organization, forever — charging
 * again for re-reading a shortlist already paid for would be indefensible.
 */
it("unlocking a candidate charges once and stays unlocked", async () => {
  const e = await makeUser("employer");
  await setPlan(e.id, "solo_starter");
  const seeker = await makeSeeker();

  const before = await balance(e.id, "cv_summary");

  const first = await e.client.rpc("unlock_candidate", { p_seeker: seeker.id });
  expect(first.error).toBeNull();
  expect(first.data).toBe(true);

  const second = await e.client.rpc("unlock_candidate", { p_seeker: seeker.id });
  expect(second.error).toBeNull();
  expect(second.data).toBe(false); // already unlocked; nothing spent

  const after = await balance(e.id, "cv_summary");
  expect(after.used).toBe(before.used + 1);
});

it("refuses an unlock once the allowance is spent, and leaves the candidate locked", async () => {
  const e = await makeUser("employer");
  await setPlan(e.id, "solo_starter");
  const seeker = await makeSeeker();

  // Spend the whole cv_summary allowance.
  const { total } = await balance(e.id, "cv_summary");
  await service()
    .from("employer_credits")
    .update({ used: total })
    .eq("employer_id", e.id)
    .eq("credit_type", "cv_summary");

  const { error } = await e.client.rpc("unlock_candidate", { p_seeker: seeker.id });
  expect(error?.message ?? "").toMatch(/insufficient cv_summary credits/i);

  const { data: rows } = await service()
    .from("candidate_unlocks")
    .select("seeker_id")
    .eq("employer_id", e.id);
  expect(rows ?? []).toHaveLength(0);
});

/**
 * Top-ups are bought outright. A window roll resets `used` and recomputes
 * `carried`, and must never touch `purchased` — expiring paid-for credits at a
 * month boundary would be taking back something already sold.
 */
it("top-ups add spendable credits and survive a window roll", async () => {
  const e = await makeUser("employer");
  await setPlan(e.id, "solo_starter");

  const reference = `test_${rnd()}`;
  const first = await service().rpc("grant_credits", {
    p_employer: e.id,
    p_credit_type: "cv_search",
    p_amount: 25,
    p_reference: reference,
  });
  expect(first.data).toBe(true);

  // The same Stripe event delivered twice must not grant twice.
  const replay = await service().rpc("grant_credits", {
    p_employer: e.id,
    p_credit_type: "cv_search",
    p_amount: 25,
    p_reference: reference,
  });
  expect(replay.data).toBe(false);

  const afterGrant = await balance(e.id, "cv_search");
  expect(afterGrant.purchased).toBe(25);

  // Force the monthly window to look elapsed, then re-sync.
  await service()
    .from("employer_credits")
    .update({
      used: 5,
      period_start: new Date(Date.now() - 70 * 864e5).toISOString(),
      period_end: new Date(Date.now() - 40 * 864e5).toISOString(),
    })
    .eq("employer_id", e.id)
    .eq("credit_type", "cv_search");
  await service().rpc("sync_employer_credits_for", { p_employer: e.id });

  const afterRoll = await balance(e.id, "cv_search");
  expect(afterRoll.used).toBe(0);
  expect(afterRoll.purchased).toBe(25);
});

/** Starter does not carry; Growth and Pro carry one month's worth. */
it("rolls unused allowance over only on the tiers that include it", async () => {
  const starter = await makeUser("employer");
  await setPlan(starter.id, "solo_starter");
  const growth = await makeUser("employer");
  await setPlan(growth.id, "solo_growth");

  for (const e of [starter, growth]) {
    await service()
      .from("employer_credits")
      .update({
        used: 5,
        period_start: new Date(Date.now() - 70 * 864e5).toISOString(),
        period_end: new Date(Date.now() - 40 * 864e5).toISOString(),
      })
      .eq("employer_id", e.id)
      .eq("credit_type", "cv_search");
    await service().rpc("sync_employer_credits_for", { p_employer: e.id });
  }

  const s = await balance(starter.id, "cv_search");
  expect(s.carried).toBe(0);

  const g = await balance(growth.id, "cv_search");
  // 60 allowed, 5 spent => 55 carried into the new window.
  expect(g.carried).toBe(55);
});

it("an employer cannot grant themselves credits", async () => {
  const e = await makeUser("employer");
  await setPlan(e.id, "solo_starter");
  const { error } = await e.client.rpc("grant_credits", {
    p_employer: e.id,
    p_credit_type: "cv_search",
    p_amount: 1000,
    p_reference: null,
  });
  expect(error).not.toBeNull();
});

/**
 * The kind decides which products the account is shown, so flipping it under a
 * running subscription would leave the account on a plan it may not hold.
 */
it("refuses to switch account kind while a subscription from the other family is live", async () => {
  const e = await makeUser("employer");
  await setPlan(e.id, "premium");

  const { error } = await e.client.rpc("set_account_kind", { p_kind: "individual" });
  expect(error?.message ?? "").toMatch(/end your company subscription/i);

  await setPlan(e.id, "free");
  expect((await e.client.rpc("set_account_kind", { p_kind: "individual" })).error).toBeNull();

  const { data } = await service()
    .from("employer_profiles")
    .select("account_kind")
    .eq("profile_id", e.id)
    .single();
  expect(data!.account_kind).toBe("individual");
});

it("converting to a company account keeps the organization and its history", async () => {
  const e = await makeUser("employer");
  await service().from("employer_profiles").update({ account_kind: "individual" }).eq("profile_id", e.id);
  await setPlan(e.id, "free");

  const seeker = await makeSeeker();
  await service().from("candidate_unlocks").insert({ employer_id: e.id, seeker_id: seeker.id });

  const { error } = await e.client.rpc("convert_to_company_account", { p_company_name: "Acme Hiring" });
  expect(error).toBeNull();

  const { data: profile } = await service()
    .from("employer_profiles")
    .select("account_kind, company_name")
    .eq("profile_id", e.id)
    .single();
  expect(profile!.account_kind).toBe("company");
  expect(profile!.company_name).toBe("Acme Hiring");

  // Same organization id, so everything keyed on it survives the conversion.
  const { data: unlocks } = await service()
    .from("candidate_unlocks")
    .select("seeker_id")
    .eq("employer_id", e.id);
  expect(unlocks ?? []).toHaveLength(1);
});

/** Branding is free for 12 months from account creation, then paid. */
it("grants 12 months of employer branding to a new organization", async () => {
  const e = await makeUser("employer");

  const { data: grant } = await service()
    .from("employer_branding_grants")
    .select("free_until")
    .eq("organization_id", e.id)
    .single();
  expect(grant).not.toBeNull();

  const months = (Date.parse(grant!.free_until) - Date.now()) / (30 * 864e5);
  expect(months).toBeGreaterThan(11);

  expect((await e.client.rpc("branding_included", { p_org: e.id })).data).toBe(true);

  await service()
    .from("employer_branding_grants")
    .update({ free_until: new Date(Date.now() - 864e5).toISOString() })
    .eq("organization_id", e.id);
  expect((await e.client.rpc("branding_included", { p_org: e.id })).data).toBe(false);

  // Premium includes branding outright, whatever the grant says.
  await setPlan(e.id, "premium");
  expect((await e.client.rpc("branding_included", { p_org: e.id })).data).toBe(true);
});
