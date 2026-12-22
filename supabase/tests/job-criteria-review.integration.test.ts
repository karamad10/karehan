import { Client } from "pg";
import { createClient } from "@supabase/supabase-js";
import { URL, SERVICE, wsOpts, makeUser, baseJob } from "./helpers";
import { DB_URL } from "./rls-probe";
import { protectedCriteria } from "../functions/_shared/ai-guard";

/**
 * B5 follow-up (Q6): jobs that set or mention a protected criterion go on the
 * admin review list (Jobs › To review) until an admin marks them reviewed.
 */

const service = createClient(URL, SERVICE, wsOpts);

// Sentences both detectors must agree on: the AI filter (TypeScript) and the
// review list (SQL). Covers each criterion, Arabic, and the look-alikes.
const CORPUS = [
  "Male only. Night shifts.",
  "Female candidates preferred",
  "Candidates must be under 30 years old.",
  "Age: 25-35",
  "UAE nationals only (Emiratisation role).",
  "Omani national preferred",
  "Muslim candidates preferred",
  "Single candidates only. Attach a recent photo with your CV.",
  "Must not be pregnant",
  "Fair-skinned applicants",
  "Must be medically fit with no health issues",
  "للرجال فقط",
  "الجنسية: إماراتي",
  "أعزب",
  "Single sign-on and single source of truth for finance data",
  "International team, competitive package and average workload",
  "Work with the National Bank and the national grid",
  "Experience delivering projects for a national or regional electricity distribution utility",
  "Strong English and Arabic communication skills",
  "Manage the stage usage of the young company's ladies' wear section",
];

let db: Client;
beforeAll(async () => { db = new Client({ connectionString: DB_URL }); await db.connect(); });
afterAll(async () => { await db.end(); });

it("the SQL review list and the AI filter flag the same sentences", async () => {
  for (const s of CORPUS) {
    const { rows } = await db.query("select private.protected_criteria($1) as c", [s]);
    expect([...rows[0].c].sort()).toEqual([...protectedCriteria(s)].sort());
  }
});

async function flags(id: string) {
  const { data } = await service.from("jobs").select("criteria_flags, criteria_reviewed_at").eq("id", id).single();
  return data as { criteria_flags: string[]; criteria_reviewed_at: string | null };
}

it("a job with a gender or nationality field, or such words, is flagged; a plain job is not", async () => {
  // A new employer each time: a free account has two job credits.
  const ins = async (over: Record<string, unknown>) => {
    const e = await makeUser("employer");
    const { data, error } = await e.client.from("jobs").insert(baseJob(e.id, { status: "draft", ...over })).select("id").single();
    if (error) throw new Error(error.message);
    return data!.id as string;
  };
  expect((await flags(await ins({}))).criteria_flags).toEqual([]);
  expect((await flags(await ins({ gender_preference: "male" }))).criteria_flags).toEqual(["gender"]);
  expect((await flags(await ins({ gender_preference: "prefer_not_to_say" }))).criteria_flags).toEqual([]);
  expect((await flags(await ins({ nationality_requirement: "United Arab Emirates" }))).criteria_flags).toEqual(["nationality"]);
  expect((await flags(await ins({ description: "Muslim candidates preferred. Under 30 years old." }))).criteria_flags).toEqual(["age", "religion"]);
});

it("only the admin site can mark a job reviewed; a new criterion puts it back on the list", async () => {
  const e = await makeUser("employer");
  const { data: job } = await e.client.from("jobs").insert(baseJob(e.id, { gender_preference: "male" })).select("id").single();
  const id = job!.id as string;

  // The employer can't clear it themselves.
  await e.client.from("jobs").update({ criteria_reviewed_at: new Date().toISOString() }).eq("id", id);
  expect((await flags(id)).criteria_reviewed_at).toBeNull();

  // The admin site (service role) can, and it is audit-logged.
  await service.from("jobs").update({ criteria_reviewed_at: new Date().toISOString() }).eq("id", id);
  expect((await flags(id)).criteria_reviewed_at).not.toBeNull();
  const { data: log } = await service.from("audit_log").select("action").eq("target_id", id).eq("action", "job.criteria_reviewed");
  expect(log).toHaveLength(1);

  // An unrelated edit keeps it reviewed…
  await e.client.from("jobs").update({ location_text: "Abu Dhabi" }).eq("id", id);
  expect((await flags(id)).criteria_reviewed_at).not.toBeNull();

  // …adding a new criterion sends it back for review.
  await e.client.from("jobs").update({ nationality_requirement: "United Arab Emirates" }).eq("id", id);
  const after = await flags(id);
  expect(after.criteria_flags).toEqual(["gender", "nationality"]);
  expect(after.criteria_reviewed_at).toBeNull();
});
