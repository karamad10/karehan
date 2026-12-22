import { createClient } from "@supabase/supabase-js";
import { URL, ANON, SERVICE, wsOpts, makeUser, baseJob, rnd } from "./helpers";

/**
 * The public website (talentsouq.it.com) reads the live board through these
 * security-definer RPCs, never through table policies (report RPT-2026-014 §6:
 * the site showed demo data). A signed-out visitor must see only what is
 * genuinely public, and only whitelisted columns.
 */
const anon = () => createClient(URL, ANON, wsOpts);
const service = () => createClient(URL, SERVICE, wsOpts);

const JOB_CARD_KEYS = [
  "id", "title", "title_ar", "category", "employment_type", "location_mode", "location_text",
  "salary_min", "salary_max", "salary_currency", "salary_period", "is_featured", "is_confidential", "external_apply",
  "created_at", "application_deadline", "summary", "company_name", "company_logo_url",
  "company_industry", "company_career_slug", "company_verified",
].sort();

const COMPANY_KEYS = [
  "name", "logo_url", "industry", "size", "hq_location", "summary", "career_page_slug",
  "is_featured_employer", "open_roles", "verified",
].sort();

type Card = Record<string, unknown> & { id: string };
type Board = {
  total: number;
  items: Card[];
  facets: {
    categories: { name: string; count: number }[];
    employment_types: { value: string; count: number }[];
    location_modes: { value: string; count: number }[];
  };
};

/** An employer on Premium, so the Free plan's two-job cap does not limit the fixtures. */
async function employer(company?: Record<string, unknown>) {
  const e = await makeUser("employer");
  const name = `Acme ${rnd()}`;
  await service().from("employer_profiles").update({ company_name: name, ...company }).eq("profile_id", e.id);
  const now = Date.now();
  await service().from("subscriptions").upsert({
    employer_id: e.id,
    plan: "premium",
    status: "active",
    billing_mode: "upfront",
    term_start: new Date(now - 30 * 864e5).toISOString(),
    term_end: new Date(now + 335 * 864e5).toISOString(),
  });
  return { ...e, name };
}

async function job(e: Awaited<ReturnType<typeof makeUser>>, over: Record<string, unknown> = {}) {
  const { data, error } = await e.client.from("jobs").insert(baseJob(e.id, over)).select("id").single();
  if (error) throw error;
  return data!.id as string;
}

async function board(args: Record<string, unknown>): Promise<Board> {
  const { data, error } = await anon().rpc("public_jobs", args);
  if (error) throw error;
  return data as Board;
}

describe("public_jobs", () => {
  it("lists an active job and hides paused, draft, moderated, test-data and expired ones", async () => {
    const tag = `Tag${rnd()}`;
    const e = await employer();
    const live = await job(e, { title: `${tag} live` });
    const paused = await job(e, { title: `${tag} paused`, status: "paused" });
    const draft = await job(e, { title: `${tag} draft`, status: "draft" });
    const hidden = await job(e, { title: `${tag} hidden` });
    const test = await job(e, { title: `${tag} test` });
    const expired = await job(e, { title: `${tag} expired` });
    await service().from("jobs").update({ hidden_by_admin: true }).eq("id", hidden);
    await service().from("jobs").update({ is_test_data: true }).eq("id", test);
    await service().from("jobs").update({ application_deadline: "2020-01-01" }).eq("id", expired);

    const { items, total } = await board({ p_q: tag });
    expect(items.map((i) => i.id)).toEqual([live]);
    expect(total).toBe(1);
    for (const id of [paused, draft, hidden, test, expired]) {
      expect(items.map((i) => i.id)).not.toContain(id);
    }
  });

  it("hides every job of a suspended or test-data employer", async () => {
    const tag = `Tag${rnd()}`;
    const suspended = await employer();
    const seeded = await employer();
    await job(suspended, { title: `${tag} a` });
    await job(seeded, { title: `${tag} b` });
    await service().from("profiles").update({ status: "suspended" }).eq("id", suspended.id);
    await service().from("profiles").update({ is_test_data: true }).eq("id", seeded.id);
    expect((await board({ p_q: tag })).total).toBe(0);
  });

  it("returns exactly the whitelisted columns — no employer id, contact or moderation data", async () => {
    const tag = `Tag${rnd()}`;
    const e = await employer({ contact_email: "private@corp.example" });
    await job(e, { title: `${tag} role`, description: "  Lots   of\n\nwhitespace ".repeat(40) });
    const [card] = (await board({ p_q: tag })).items;
    expect(Object.keys(card!).sort()).toEqual(JOB_CARD_KEYS);
    expect(JSON.stringify(card)).not.toContain("private@corp.example");
    expect((card!.summary as string).length).toBeLessThanOrEqual(180);
    expect(card!.summary).not.toMatch(/\s{2}|\n/);
    expect(card!.external_apply).toBe(false);
  });

  it("searches title, Arabic title and company name", async () => {
    const tag = `Tag${rnd()}`;
    const e = await employer();
    const byTitle = await job(e, { title: `${tag} engineer` });
    const byArabic = await job(e, { title: "Accountant", title_ar: `محاسب ${tag}` });
    const other = await employer();
    const byCompany = await job(other, { title: "Designer" });
    await service().from("employer_profiles").update({ company_name: `${tag} Holdings` }).eq("profile_id", other.id);

    const ids = (await board({ p_q: tag })).items.map((i) => i.id).sort();
    expect(ids).toEqual([byTitle, byArabic, byCompany].sort());
  });

  // Since B1 (20261222130000_job_search) punctuation is a word break, like a
  // space: "Dubai, UAE" and "Dubai UAE" are the same search. So % and _ are
  // never wildcards; they're simply ignored.
  it("ignores % and _ instead of treating them as wildcards, and caps a huge query without an error", async () => {
    const tag = `Tag${rnd()}`;
    const e = await employer();
    const percent = await job(e, { title: `${tag} 100% remote` });
    const plain = await job(e, { title: `${tag} 100 remote` });
    expect((await board({ p_q: `${tag} 100%` })).items.map((i) => i.id).sort()).toEqual([percent, plain].sort());
    expect((await board({ p_q: `${tag}_`, p_employer: e.id })).total).toBe(2);
    expect((await board({ p_q: `${tag}_%`, p_employer: e.id })).total).toBe(2);
    await expect(board({ p_q: "x".repeat(500) })).resolves.toMatchObject({ total: 0 });
  });

  it("narrows by location separately from the search term", async () => {
    const tag = `Tag${rnd()}`;
    const e = await employer();
    const damascus = await job(e, { title: `${tag} a`, location_text: "Damascus, Syria" });
    await job(e, { title: `${tag} b`, location_text: "Dubai, UAE" });
    expect((await board({ p_q: tag, p_location: "syria" })).items.map((i) => i.id)).toEqual([damascus]);
    // Punctuation only is no location at all.
    expect((await board({ p_q: tag, p_location: "%" })).total).toBe(2);
  });

  it("clamps the page size to 100", async () => {
    const { items } = await board({ p_limit: 500 });
    expect(items.length).toBeLessThanOrEqual(100);
  });

  it("filters by category, type, mode and employer, and counts facets over the search", async () => {
    const tag = `Tag${rnd()}`;
    const e = await employer();
    await job(e, { title: `${tag} 1`, category: "Engineering", employment_type: "full_time", location_mode: "remote" });
    await job(e, { title: `${tag} 2`, category: "Engineering", employment_type: "contract", location_mode: "on_site" });
    await job(e, { title: `${tag} 3`, category: "Design", employment_type: "full_time", location_mode: "remote" });

    const all = await board({ p_q: tag });
    expect(all.total).toBe(3);
    expect(all.facets.categories).toEqual([{ name: "Engineering", count: 2 }, { name: "Design", count: 1 }]);
    expect(all.facets.employment_types).toEqual(
      expect.arrayContaining([{ value: "full_time", count: 2 }, { value: "contract", count: 1 }]),
    );

    const eng = await board({ p_q: tag, p_category: "Engineering" });
    expect(eng.total).toBe(2);
    // Facets describe the search, not the facet selection, so the visitor can switch.
    expect(eng.facets.categories).toEqual(all.facets.categories);
    expect((await board({ p_q: tag, p_employment_type: "contract" })).total).toBe(1);
    expect((await board({ p_q: tag, p_location_mode: "remote" })).total).toBe(2);

    const other = await employer();
    await job(other, { title: `${tag} 4` });
    expect((await board({ p_q: tag, p_employer: e.id })).total).toBe(3);
  });

  it("pages with limit and offset, newest first", async () => {
    const tag = `Tag${rnd()}`;
    const e = await employer();
    const first = await job(e, { title: `${tag} older` });
    const second = await job(e, { title: `${tag} newer` });
    await service().from("jobs").update({ created_at: "2026-01-01T00:00:00Z" }).eq("id", first);
    expect((await board({ p_q: tag, p_limit: 1 })).items.map((i) => i.id)).toEqual([second]);
    expect((await board({ p_q: tag, p_limit: 1, p_offset: 1 })).items.map((i) => i.id)).toEqual([first]);
  });
});

describe("public_companies", () => {
  it("lists employers with a public job or a published career page, with open_roles and no contact data", async () => {
    const hiring = await employer({ contact_email: "hr@corp.example", contact_phone: "+971500000001" });
    await job(hiring);
    await job(hiring);
    await job(hiring, { status: "draft" });
    const quiet = await employer();
    const branded = await employer({ career_page_enabled: true, career_page_slug: `brand-${rnd()}` });

    const { data, error } = await anon().rpc("public_companies");
    expect(error).toBeNull();
    const rows = data as Record<string, unknown>[];
    const byName = (n: string) => rows.find((r) => r.name === n);
    expect(byName(hiring.name)).toMatchObject({ open_roles: 2, career_page_slug: null });
    expect(byName(branded.name)).toMatchObject({ open_roles: 0 });
    expect(byName(quiet.name)).toBeUndefined();
    expect(Object.keys(byName(hiring.name)!).sort()).toEqual(COMPANY_KEYS);
    expect(JSON.stringify(rows)).not.toMatch(/hr@corp\.example|\+971500000001/);
  });
});

describe("public_career_page", () => {
  it("is null for an unknown or unpublished slug", async () => {
    const slug = `off-${rnd()}`;
    await employer({ career_page_enabled: false, career_page_slug: slug });
    expect((await anon().rpc("public_career_page", { p_slug: slug })).data).toBeNull();
    expect((await anon().rpc("public_career_page", { p_slug: `missing-${rnd()}` })).data).toBeNull();
  });

  it("returns the company, its public jobs and only published media", async () => {
    const slug = `on-${rnd()}`;
    const e = await employer({
      career_page_enabled: true, career_page_slug: slug, career_page_headline: "Build with us",
      contact_email: "careers-private@corp.example",
    });
    const live = await job(e);
    await job(e, { status: "paused" });
    await service().from("company_media").insert([
      { organization_id: e.id, kind: "story", title: "Why I joined", body: "Because.", is_published: true },
      { organization_id: e.id, kind: "story", title: "Draft story", body: "Not yet.", is_published: false },
      { organization_id: e.id, kind: "video", title: "A day here", video_url: "https://youtu.be/abc", is_published: true },
    ]);

    const { data, error } = await anon().rpc("public_career_page", { p_slug: slug });
    expect(error).toBeNull();
    const page = data as {
      company: Record<string, unknown>;
      jobs: Card[];
      stories: Record<string, unknown>[];
      videos: Record<string, unknown>[];
    };
    expect(page.company).toMatchObject({ name: e.name, career_page_headline: "Build with us", career_page_slug: slug });
    expect(page.jobs.map((j) => j.id)).toEqual([live]);
    expect(Object.keys(page.jobs[0]!).sort()).toEqual(JOB_CARD_KEYS);
    expect(page.stories.map((s) => s.title)).toEqual(["Why I joined"]);
    expect(page.videos.map((v) => v.title)).toEqual(["A day here"]);
    expect(JSON.stringify(page)).not.toContain("careers-private@corp.example");
    expect(Object.keys(page.company)).not.toContain("profile_id");
  });
});

describe("public_job", () => {
  it("returns the Arabic title and the career slug, and hides test data", async () => {
    const slug = `job-${rnd()}`;
    const e = await employer({ career_page_enabled: true, career_page_slug: slug });
    const id = await job(e, { title: "Accountant", title_ar: "محاسب" });
    const { data } = await anon().rpc("public_job", { p_id: id });
    expect(data).toMatchObject({ title_ar: "محاسب", company_career_slug: slug });
    expect(Object.keys(data as object)).not.toContain("employer_id");

    await service().from("jobs").update({ is_test_data: true }).eq("id", id);
    expect((await anon().rpc("public_job", { p_id: id })).data).toBeNull();
  });
});

// Found while building this: a table-wide anon grant on employer_profiles let
// a signed-out visitor read contact email, phone and trade licence number of
// every company with a published career page.
it("does not expose employer_profiles to anonymous readers", async () => {
  const e = await employer({ career_page_enabled: true, career_page_slug: `leak-${rnd()}`, contact_email: "x@corp.example" });
  const { data } = await anon().from("employer_profiles").select("contact_email").eq("profile_id", e.id);
  expect(data ?? []).toHaveLength(0);
});
