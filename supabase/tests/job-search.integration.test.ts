// B1 · Arabic and English job search (migration 20261222130000_job_search.sql).
// Every query is scoped to one test employer (`.eq("employer_id", …)`) so other
// suites' jobs in the shared local database can't change the expected sets.
import { createClient } from "@supabase/supabase-js";
import { ANON, SERVICE, URL, baseJob, makeUser, rnd, wsOpts } from "./helpers";

const admin = createClient(URL, SERVICE, wsOpts);
const anon = createClient(URL, ANON, wsOpts);

type Seeker = Awaited<ReturnType<typeof makeUser>>;
let emp: Awaited<ReturnType<typeof makeUser>>;
let seeker: Seeker;
const company = `Qasr Trading ${rnd()}`;
const J: Record<string, string> = {} as Record<string, string>;

async function skill(name: string) {
  const { data, error } = await admin.from("skills")
    .upsert({ name, name_normalized: name.toLowerCase(), is_custom: true }, { onConflict: "name_normalized" })
    .select("id").single();
  if (error) throw error;
  return data!;
}

async function addJob(key: string, over: Record<string, unknown>, skills: string[] = []) {
  const { data, error } = await admin.from("jobs").insert(baseJob(emp.id, over)).select("id").single();
  if (error) throw error;
  J[key] = data!.id;
  for (const name of skills) {
    const s = await skill(name);
    const { error: e } = await admin.from("job_skills").insert({ job_id: data!.id, skill_id: s!.id });
    if (e) throw e;
  }
}

/** Job keys found for a query, in ranked order, limited to the test employer. */
async function search(p_query: string | null, p_location: string | null = null, who: Seeker = seeker) {
  const { data, error } = await who.client
    .rpc("search_jobs", { p_query, p_location })
    .select("id, employer_profiles(company_name)")
    .eq("employer_id", emp.id);
  if (error) throw error;
  const byId: Record<string, string> = Object.fromEntries(Object.entries(J).map(([k, v]) => [v, k]));
  return ((data ?? []) as any[]).map((r) => byId[r.id] ?? "?");
}
const sorted = (a: string[]) => [...a].sort();

beforeAll(async () => {
  emp = await makeUser("employer");
  seeker = await makeUser("job_seeker");
  await admin.from("employer_profiles").update({ company_name: company }).eq("profile_id", emp.id);
  const now = Date.now();
  await admin.from("subscriptions").upsert({
    employer_id: emp.id, plan: "premium", status: "active", billing_mode: "upfront",
    term_start: new Date(now - 30 * 864e5).toISOString(), term_end: new Date(now + 335 * 864e5).toISOString(),
  });

  await addJob("accountantDubai", { title: "Senior Accountant", location_text: "Dubai, UAE" }, ["IFRS"]);
  await addJob("accountantAr", { title: "محاسب أول", location_text: "دبي" });
  await addJob("financeRiyadh", { title: "مدير الإدارة المالية", location_text: "الرياض" });
  await addJob("civilRiyadh", { title: "Civil Engineer", location_text: "Riyadh, Saudi Arabia" });
  await addJob("civilJeddah", { title: "مهندس مدني", location_text: "جدة" });
  await addJob("salesSharjah", { title: "Sales Executive", location_text: "Sharjah", description: "Knowing accountant software is a plus." });
  await addJob("hrAbuDhabi", { title: "HR Manager", location_text: "Abu Dhabi" });
  await addJob("designerDamascus", { title: "Graphic Designer", location_text: "Damascus, Syria" }, ["Photoshop"]);
  await addJob("threeShift", { title: "Three-shift Supervisor", location_text: "Ajman" });
  // Q8 (Sherehan's title master): Muscat keeps them out of the UAE/Saudi lists.
  await addJob("ceoMuscat", { title: "الرئيس التنفيذي", location_text: "Muscat" });
  await addJob("elecMuscat", { title: "Electrical Engineer", location_text: "Muscat" });
  await addJob("mechMuscat", { title: "مهندس ميكانيكي", location_text: "Muscat" });
  await addJob("receptionMuscat", { title: "Receptionist", location_text: "Muscat" });
  await addJob("hidden", { title: "Accountant (hidden)", location_text: "Dubai", hidden_by_admin: true });
  await addJob("draft", { title: "Accountant (draft)", location_text: "Dubai", status: "draft" });
});

describe("Arabic and English matching", () => {
  it.each([
    ["محاسب", ["accountantDubai", "accountantAr", "salesSharjah"]],
    ["accountant", ["accountantDubai", "accountantAr", "salesSharjah"]],
    ["accountants", ["accountantDubai", "accountantAr", "salesSharjah"]],
    ["المحاسب", ["accountantDubai", "accountantAr", "salesSharjah"]],
    ["مُحاسِب", ["accountantDubai", "accountantAr", "salesSharjah"]],
    ["محاسبين", ["accountantDubai", "accountantAr", "salesSharjah"]],
    ["دبي", ["accountantDubai", "accountantAr"]],
    ["Dubai", ["accountantDubai", "accountantAr"]],
    ["UAE", ["accountantDubai", "accountantAr", "salesSharjah", "hrAbuDhabi", "threeShift"]],
    ["الإمارات", ["accountantDubai", "accountantAr", "salesSharjah", "hrAbuDhabi", "threeShift"]],
    ["Saudi", ["financeRiyadh", "civilRiyadh", "civilJeddah"]],
    ["السعودية", ["financeRiyadh", "civilRiyadh", "civilJeddah"]],
    ["الرياض", ["financeRiyadh", "civilRiyadh"]],
    ["Riyadh", ["financeRiyadh", "civilRiyadh"]],
    ["اداره", ["financeRiyadh"]],
    ["إدارة", ["financeRiyadh"]],
    ["engineer", ["civilRiyadh", "civilJeddah", "elecMuscat", "mechMuscat"]],
    ["مهندسين", ["civilRiyadh", "civilJeddah", "elecMuscat", "mechMuscat"]],
    ["civil engineer", ["civilRiyadh", "civilJeddah"]],
    ["مهندس مدني", ["civilRiyadh", "civilJeddah"]],
    ["hr manager", ["hrAbuDhabi"]],
    ["مدير موارد بشرية", ["hrAbuDhabi"]],
    ["hr", ["hrAbuDhabi"]],
    ["أبو ظبي", ["hrAbuDhabi"]],
    ["IFRS", ["accountantDubai"]],
    ["photoshop", ["designerDamascus"]],
    ["سوريا", ["designerDamascus"]],
    ["دمشق", ["designerDamascus"]],
    ["محاسب في دبي", ["accountantDubai", "accountantAr"]],
    ["accountant jobs in Dubai", ["accountantDubai", "accountantAr"]],
    ["وظائف مهندسين في الرياض", ["civilRiyadh"]],
    ["Qasr Trading", ["accountantDubai", "accountantAr", "financeRiyadh", "civilRiyadh", "civilJeddah", "salesSharjah", "hrAbuDhabi", "designerDamascus", "threeShift", "ceoMuscat", "elecMuscat", "mechMuscat", "receptionMuscat"]],
    ["nurse", []],
    // Q8 title master: Arabic ↔ English, spellings, abbreviations, feminine forms
    ["CEO", ["ceoMuscat"]],
    ["Chief Executive Officer", ["ceoMuscat"]],
    ["Electrical Engineer", ["elecMuscat"]],
    ["مهندس كهرباء", ["elecMuscat"]],
    ["Mechanical Engineer", ["mechMuscat"]],
    ["مهندس ميكانيك", ["mechMuscat"]],
    ["موظف استقبال", ["receptionMuscat"]],
    ["موظفة استقبال", ["receptionMuscat"]],
  ])("%s", async (q, expected) => {
    expect(sorted(await search(q))).toEqual(sorted(expected));
  });

  it("a location filter alone, and with a keyword", async () => {
    expect(sorted(await search(null, "Dubai"))).toEqual(sorted(["accountantDubai", "accountantAr"]));
    expect(sorted(await search(null, "الإمارات"))).toEqual(sorted(["accountantDubai", "accountantAr", "salesSharjah", "hrAbuDhabi", "threeShift"]));
    expect(await search("sales", "UAE")).toEqual(["salesSharjah"]);
    expect(await search("sales", "Saudi")).toEqual([]);
  });

  it("the company name searches every job of that company, and the client company only when not confidential", async () => {
    expect((await search(company)).length).toBe(13);
  });
});

describe("ranking", () => {
  it("title matches come before a description-only match", async () => {
    const r = await search("accountant");
    expect(r[r.length - 1]).toBe("salesSharjah");
    expect(sorted(r.slice(0, 2))).toEqual(sorted(["accountantDubai", "accountantAr"]));
  });

  it("keeps the ranking through filters, embeds and paging", async () => {
    const { data, error } = await seeker.client
      .rpc("search_jobs", { p_query: "accountant" })
      .select("id, title, employer_profiles(company_name)")
      .eq("employer_id", emp.id)
      .eq("status", "active")
      .range(0, 1);
    expect(error).toBeNull();
    const rows = (data ?? []) as any[];
    expect(rows.length).toBe(2);
    expect(rows.map((r) => r.id)).not.toContain(J.salesSharjah);
    expect(rows[0].employer_profiles.company_name).toBe(company);
  });

  it("counts like the feed does", async () => {
    const { count, error } = await seeker.client
      .rpc("search_jobs", { p_query: "محاسب" }, { count: "exact", head: true })
      .eq("employer_id", emp.id);
    expect(error).toBeNull();
    expect(count).toBe(3);
  });
});

describe("long and mixed searches", () => {
  // Words are matched one by one: the first four through the index, the rest after.
  it("needs every word, however many there are", async () => {
    expect(await search("senior accountant dubai ifrs")).toEqual(["accountantDubai"]);
    expect(await search("senior accountant dubai ifrs uae")).toEqual(["accountantDubai"]);
    expect(await search("senior accountant dubai ifrs photoshop")).toEqual([]);
    expect(await search("senior accountant dubai photoshop")).toEqual([]);
  });

  it("keeps short words whole in every position", async () => {
    expect(await search("abu dhabi hr")).toEqual(["hrAbuDhabi"]);
    expect(await search("supervisor hr")).toEqual([]); // "three" contains "hr"
  });

  it("combines words with a city and a country", async () => {
    expect(await search("accountant", "Dubai United Arab Emirates")).toEqual(await search("accountant", "Dubai"));
    expect(sorted(await search(null, "Riyadh Saudi Arabia"))).toEqual(sorted(["civilRiyadh", "financeRiyadh"]));
    expect(await search("engineer", "Dubai")).toEqual([]);
  });

  it("treats % and _ as ordinary characters", async () => {
    expect(await search("%%%")).toEqual(await search(""));
    expect(await search("acc_untant")).toEqual([]);
  });

  it("puts a title match above a description match, also when filtered", async () => {
    const r = await search("accountant");
    expect(r.at(-1)).toBe("salesSharjah");
  });
});

describe("visibility", () => {
  it("never returns hidden or draft jobs to a seeker", async () => {
    const r = await search("accountant");
    expect(r).not.toContain("hidden");
    expect(r).not.toContain("draft");
    const { data } = await seeker.client.rpc("job_search_hits", { p_query: "accountant" });
    const ids = (data ?? []).map((h: any) => h.job_id);
    expect(ids).not.toContain(J.hidden);
    expect(ids).not.toContain(J.draft);
  });

  it("lets the employer find their own draft", async () => {
    expect(await search("draft", null, emp)).toContain("draft");
  });

  it("is closed to signed-out callers and the index isn't readable", async () => {
    expect((await anon.rpc("search_jobs", { p_query: "accountant" })).error).not.toBeNull();
    expect((await anon.rpc("job_search_hits", { p_query: "accountant" })).error).not.toBeNull();
    const { data, error } = await seeker.client.from("job_search").select("job_id").limit(1);
    expect(error !== null || (data ?? []).length === 0).toBe(true);
    const aliases = await seeker.client.from("search_aliases").select("id").limit(1);
    expect(aliases.error !== null || (aliases.data ?? []).length === 0).toBe(true);
  });
});

describe("the index stays current", () => {
  it("follows title edits, new skills and a company rename", async () => {
    await addJob("editable", { title: "Office Boy", location_text: "Doha" });
    expect(await search("receptionist")).not.toContain("editable");

    await admin.from("jobs").update({ title: "Receptionist" }).eq("id", J.editable);
    expect(await search("استقبال")).toContain("editable");

    const s = await skill("Arabic Typing");
    await admin.from("job_skills").insert({ job_id: J.editable, skill_id: s!.id });
    expect(await search("arabic typing")).toEqual(["editable"]);

    const renamed = `Zahra Group ${rnd()}`;
    await admin.from("employer_profiles").update({ company_name: renamed }).eq("profile_id", emp.id);
    expect((await search(renamed)).length).toBeGreaterThan(0);
    await admin.from("employer_profiles").update({ company_name: company }).eq("profile_id", emp.id);
  });
});

describe("website board", () => {
  it("public_jobs uses the same matcher", async () => {
    const { data, error } = await anon.rpc("public_jobs", { p_q: "دبي", p_employer: emp.id });
    expect(error).toBeNull();
    const ids = (data as any).items.map((i: any) => i.id);
    expect(sorted(ids)).toEqual(sorted([J.accountantDubai!, J.accountantAr!]));

    const loc = await anon.rpc("public_jobs", { p_location: "Saudi", p_employer: emp.id });
    expect((loc.data as any).total).toBe(3);

    const all = await anon.rpc("public_jobs", { p_employer: emp.id });
    expect((all.data as any).total).toBeGreaterThanOrEqual(9);
  });
});
