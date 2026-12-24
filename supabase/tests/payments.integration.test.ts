import { createClient } from "@supabase/supabase-js";
import ws from "ws";
import { PLANS, PLAN_LIMITS, type Plan } from "../../packages/shared/src/plans";
import { URL, SERVICE, makeUser, baseJob } from "./helpers";

const service = () =>
  createClient(URL, SERVICE, {
    realtime: { transport: ws as unknown as typeof WebSocket },
  });

/** Put an employer on a tier, with a term so the quota windows are well-defined. */
async function setPlan(employerId: string, plan: "free" | "starter" | "professional" | "business" | "basic" | "premium") {
  const now = new Date();
  const termStart = new Date(now.getTime() - 30 * 864e5).toISOString();
  const termEnd = new Date(now.getTime() + 335 * 864e5).toISOString();
  await service()
    .from("subscriptions")
    .upsert({
      employer_id: employerId,
      plan,
      status: plan === "free" ? "free" : "active",
      billing_mode: plan === "free" ? null : "upfront",
      term_start: plan === "free" ? null : termStart,
      term_end: plan === "free" ? null : termEnd,
    });
}

it("free employer: cannot feature, capped at 2 active jobs", async () => {
  const e = await makeUser("employer");

  // Feature attempt should be blocked by trigger
  const { error: featErr } = await e.client
    .from("jobs")
    .insert(baseJob(e.id, { is_featured: true }));
  expect(featErr?.message ?? "").toMatch(/Featured listings require a Premium/i);

  // First two active jobs allowed on free plan
  expect((await e.client.from("jobs").insert(baseJob(e.id))).error).toBeNull();
  expect((await e.client.from("jobs").insert(baseJob(e.id))).error).toBeNull();

  // Third active job hits the cap
  const { error: capErr } = await e.client.from("jobs").insert(baseJob(e.id));
  expect(capErr?.message ?? "").toMatch(/up to 2 active jobs/i);
});

/**
 * Basic lifts the job cap but is explicitly "standard listing visibility
 * (non-featured/non-boosted)" in the bundle spec. This is the assertion that
 * catches anyone re-conflating "paid" with "may feature".
 */
it("basic employer: job cap lifted, but featuring is still refused", async () => {
  const e = await makeUser("employer");
  await setPlan(e.id, "basic");

  const { error: featErr } = await e.client
    .from("jobs")
    .insert(baseJob(e.id, { is_featured: true }));
  expect(featErr?.message ?? "").toMatch(/Featured listings require a Premium/i);

  for (let i = 0; i < 4; i++) {
    expect((await e.client.from("jobs").insert(baseJob(e.id))).error).toBeNull();
  }
});

it("premium employer: featured allowed and quota lifted", async () => {
  const e = await makeUser("employer");
  await setPlan(e.id, "premium");

  expect(
    (await e.client.from("jobs").insert(baseJob(e.id, { is_featured: true }))).error,
  ).toBeNull();

  for (let i = 0; i < 4; i++) {
    expect((await e.client.from("jobs").insert(baseJob(e.id))).error).toBeNull();
  }
});

/**
 * The Featured Employer badge is a Premium perk that seekers can see, so it
 * lives denormalised on employer_profiles — which employers can update. Without
 * the forcing trigger, any employer could simply award themselves the badge.
 */
it("featured employer badge cannot be self-awarded and follows the tier", async () => {
  const e = await makeUser("employer");
  await setPlan(e.id, "basic");

  await e.client
    .from("employer_profiles")
    .update({ is_featured_employer: true })
    .eq("profile_id", e.id);

  const { data: afterSelfAward } = await service()
    .from("employer_profiles")
    .select("is_featured_employer")
    .eq("profile_id", e.id)
    .single();
  expect(afterSelfAward!.is_featured_employer).toBe(false);

  await setPlan(e.id, "premium");
  const { data: afterUpgrade } = await service()
    .from("employer_profiles")
    .select("is_featured_employer")
    .eq("profile_id", e.id)
    .single();
  expect(afterUpgrade!.is_featured_employer).toBe(true);

  await setPlan(e.id, "free");
  const { data: afterDowngrade } = await service()
    .from("employer_profiles")
    .select("is_featured_employer")
    .eq("profile_id", e.id)
    .single();
  expect(afterDowngrade!.is_featured_employer).toBe(false);
});

/**
 * Balances belong to the ORGANIZATION, not the person spending them
 * (20260829131000). The bundles sell 2 and 4 seats, so most callers are not the
 * owner — if this regresses, every colleague silently gets their own private
 * allowance and the quota being sold means nothing.
 */
it("credits are pooled per organization, not per user", async () => {
  const owner = await makeUser("employer");
  const member = await makeUser("job_seeker");
  await setPlan(owner.id, "basic");

  await service()
    .from("organization_members")
    .upsert({ organization_id: owner.id, user_id: member.id, role: "recruiter" });

  const before = await owner.client.rpc("consume_credit", {
    p_credit_type: "cv_search",
    p_amount: 3,
  });
  expect(before.error).toBeNull();

  const after = await member.client.rpc("consume_credit", {
    p_credit_type: "cv_search",
    p_amount: 2,
  });
  expect(after.error).toBeNull();

  // One row, owned by the organization, carrying both spends.
  const { data: rows } = await service()
    .from("employer_credits")
    .select("employer_id, used")
    .eq("credit_type", "cv_search")
    .in("employer_id", [owner.id, member.id]);

  expect(rows).toHaveLength(1);
  expect(rows![0]!.employer_id).toBe(owner.id);
  expect(rows![0]!.used).toBe(5);
});

/** A viewer must not be able to burn the organization's balance. */
it("a viewer cannot spend the organization's credits", async () => {
  const owner = await makeUser("employer");
  const viewer = await makeUser("job_seeker");
  await setPlan(owner.id, "premium");

  await service()
    .from("organization_members")
    .upsert({ organization_id: owner.id, user_id: viewer.id, role: "viewer" });

  const { error } = await viewer.client.rpc("consume_credit", {
    p_credit_type: "ai",
    p_amount: 1,
  });
  expect(error?.message ?? "").toMatch(/not allowed to spend/i);
});

/** Premium's unlimited CV search carries a null total and must never refuse. */
it("premium CV search is unlimited and never refuses", async () => {
  const e = await makeUser("employer");
  await setPlan(e.id, "premium");

  const { error } = await e.client.rpc("consume_credit", {
    p_credit_type: "cv_search",
    p_amount: 999_999,
  });
  expect(error).toBeNull();

  const { data } = await service()
    .from("employer_credits")
    .select("total, used")
    .eq("employer_id", e.id)
    .eq("credit_type", "cv_search")
    .single();
  expect(data!.total).toBeNull();
  expect(data!.used).toBe(999_999);
});

/** Seats are capped by tier and enforced in the database, not just the UI. */
it("seat count is capped by the tier", async () => {
  const owner = await makeUser("employer");
  await setPlan(owner.id, "basic");

  const second = await makeUser("job_seeker");
  const third = await makeUser("job_seeker");

  // The owner already holds one seat; basic allows two.
  const ok = await service()
    .from("organization_members")
    .insert({ organization_id: owner.id, user_id: second.id, role: "recruiter" });
  expect(ok.error).toBeNull();

  const over = await service()
    .from("organization_members")
    .insert({ organization_id: owner.id, user_id: third.id, role: "recruiter" });
  expect(over.error?.message ?? "").toMatch(/user login/i);

  // Premium raises the cap in place, without recreating anything.
  await setPlan(owner.id, "premium");
  const afterUpgrade = await service()
    .from("organization_members")
    .insert({ organization_id: owner.id, user_id: third.id, role: "recruiter" });
  expect(afterUpgrade.error).toBeNull();
});

/** Searching is metered; paging through the results of one search is not. */
it("candidate search charges once per search, not per page", async () => {
  const e = await makeUser("employer");
  await setPlan(e.id, "basic");

  const used = async () => {
    const { data } = await service()
      .from("employer_credits")
      .select("used")
      .eq("employer_id", e.id)
      .eq("credit_type", "cv_search")
      .maybeSingle();
    return data?.used ?? 0;
  };

  expect((await e.client.rpc("search_candidates", { p_filters: {}, p_limit: 5, p_offset: 0 })).error).toBeNull();
  const afterFirstPage = await used();

  expect((await e.client.rpc("search_candidates", { p_filters: {}, p_limit: 5, p_offset: 5 })).error).toBeNull();
  expect(await used()).toBe(afterFirstPage);

  // The filters-screen preview is free too.
  expect((await e.client.rpc("search_candidates_count", { p_filters: {} })).error).toBeNull();
  expect(await used()).toBe(afterFirstPage);
});

it("subscriptions are owner-read-only and client cannot write", async () => {
  const a = await makeUser("employer");
  const b = await makeUser("employer");

  await setPlan(a.id, "premium");

  // Owner can read their own subscription
  const { data: mine } = await a.client
    .from("subscriptions")
    .select("plan")
    .eq("employer_id", a.id);
  expect(mine?.[0]?.plan).toBe("premium");

  // Employer b cannot read employer a's subscription (RLS blocks cross-read)
  const { data: leak } = await b.client
    .from("subscriptions")
    .select("plan")
    .eq("employer_id", a.id);
  expect(leak ?? []).toEqual([]);

  // Client attempt to mutate subscription should be silently blocked (no write policy)
  await a.client
    .from("subscriptions")
    .update({ status: "canceled", plan: "free" })
    .eq("employer_id", a.id);

  // Service role confirms the row is unchanged
  const { data: after } = await service()
    .from("subscriptions")
    .select("status")
    .eq("employer_id", a.id)
    .single();
  expect(after!.status).toBe("active"); // unchanged by the client attempt (RLS blocks writes)
});

it("each package has its own number of active vacancies", async () => {
  const e = await makeUser("employer");
  await setPlan(e.id, "starter");
  const ids: string[] = [];
  for (let i = 0; i < 3; i++) {
    const { data, error } = await e.client.from("jobs").insert(baseJob(e.id)).select("id").single();
    expect(error).toBeNull();
    ids.push(data!.id);
  }
  const fourth = () => e.client.from("jobs").insert(baseJob(e.id));
  expect((await fourth()).error?.message ?? "").toMatch(/up to 3 active/i);
  await setPlan(e.id, "professional");
  expect((await fourth()).error).toBeNull();

  // Over the limit after dropping back: editing stays possible, publishing does not.
  await setPlan(e.id, "starter");
  const edit = await e.client.from("jobs").update({ title: "Fixed typo" }).eq("id", ids[0]!).select("title").single();
  expect(edit.error).toBeNull();
  expect(edit.data?.title).toBe("Fixed typo");
  expect((await fourth()).error?.message ?? "").toMatch(/up to 3 active/i);
});

it("the app's limits match the database for every plan", async () => {
  const { data } = await service().from("plan_features").select("plan, seats, max_active_jobs, can_post_jobs, featured_listings, ai_response_manager");
  expect(data).toHaveLength(PLANS.length);
  for (const row of data!) {
    const limits = PLAN_LIMITS[row.plan as Plan];
    expect({ plan: row.plan, seats: row.seats, jobs: row.max_active_jobs, post: row.can_post_jobs, featured: row.featured_listings, ai: row.ai_response_manager })
      .toEqual({ plan: row.plan, seats: limits.seats, jobs: limits.maxActiveJobs, post: limits.canPostJobs, featured: limits.featuredAllowed, ai: limits.aiResponseManager });
  }
});
