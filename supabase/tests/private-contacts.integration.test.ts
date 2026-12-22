import { createClient } from "@supabase/supabase-js";
import { SERVICE, URL, makeUser, postJob, wsOpts } from "./helpers";

/**
 * The only doors to seekers' contact details (migration 20261222090000):
 *  - my_private_details(): your own email, phone, date of birth, CV path
 *  - applicant_contacts(): only for people who applied to your company
 *  - org_member_emails(): only your own company's members
 */
jest.setTimeout(60_000);

const service = createClient(URL, SERVICE, wsOpts);
let seeker: Awaited<ReturnType<typeof makeUser>>;
let otherSeeker: Awaited<ReturnType<typeof makeUser>>;
let hiring: Awaited<ReturnType<typeof makeUser>>;
let stranger: Awaited<ReturnType<typeof makeUser>>;

beforeAll(async () => {
  [seeker, otherSeeker, hiring, stranger] = await Promise.all([
    makeUser("job_seeker"),
    makeUser("job_seeker"),
    makeUser("employer"),
    makeUser("employer"),
  ]);
  await service
    .from("job_seeker_profiles")
    .update({ phone: "+971500000001", date_of_birth: "1990-01-02", cv_url: `${seeker.id}/cv.pdf` })
    .eq("profile_id", seeker.id);
  const jobId = await postJob(hiring);
  const { error } = await seeker.client.from("applications").insert({ job_id: jobId, seeker_id: seeker.id });
  if (error) throw error;
});

afterAll(async () => {
  for (const u of [seeker, otherSeeker, hiring, stranger]) if (u) await service.auth.admin.deleteUser(u.id);
});

test("my_private_details returns your own details and nobody else's", async () => {
  const { data, error } = await seeker.client.rpc("my_private_details");
  expect(error).toBeNull();
  expect(data).toHaveLength(1);
  expect(data![0]).toMatchObject({ phone: "+971500000001", date_of_birth: "1990-01-02", cv_url: `${seeker.id}/cv.pdf` });
  expect(data![0].email).toMatch(/@example\.com$/);

  const { data: theirs } = await otherSeeker.client.rpc("my_private_details");
  expect(theirs![0].phone).toBeNull();
});

test("the company the seeker applied to gets their contact details", async () => {
  const { data, error } = await hiring.client.rpc("applicant_contacts", { p_seekers: [seeker.id] });
  expect(error).toBeNull();
  expect(data).toEqual([expect.objectContaining({ seeker_id: seeker.id, phone: "+971500000001", cv_url: `${seeker.id}/cv.pdf` })]);
});

test("another company, or another seeker, gets nothing", async () => {
  for (const u of [stranger, otherSeeker]) {
    const { data, error } = await u.client.rpc("applicant_contacts", { p_seekers: [seeker.id] });
    expect(error).toBeNull();
    expect(data).toEqual([]);
  }
});

test("anon cannot call any of them", async () => {
  const anon = createClient(URL, process.env.SUPABASE_ANON_KEY!, wsOpts);
  expect((await anon.rpc("my_private_details")).error).not.toBeNull();
  expect((await anon.rpc("applicant_contacts", { p_seekers: [seeker.id] })).error).not.toBeNull();
});

test("company members see each other's emails, outsiders don't", async () => {
  const { data: m } = await service.from("organization_members").select("organization_id").eq("user_id", hiring.id).maybeSingle();
  if (!m) return; // this database creates organisations lazily; nothing to check
  const { data: mine } = await hiring.client.rpc("org_member_emails", { p_org: m.organization_id });
  expect(mine!.map((r: { user_id: string }) => r.user_id)).toContain(hiring.id);
  const { data: theirs } = await stranger.client.rpc("org_member_emails", { p_org: m.organization_id });
  expect(theirs).toEqual([]);
});

/** What step 2 hides from every client. Keep in step with the migration that does it. */
const PRIVATE_COLUMNS: Record<string, string[]> = {
  job_seeker_profiles: ["phone", "date_of_birth", "cv_url", "cv_file_name"],
  profiles: ["email"],
};

/**
 * Rehearses step 2 (revoking the columns) inside a rolled-back transaction:
 * the app's column list and the RPCs keep working, and select * stops leaking.
 */
test("after the columns are locked, the app's reads still work and select * fails", async () => {
  const { Client } = await import("pg");
  const { SEEKER_PUBLIC_COLUMNS } = await import("../../apps/mobile/src/profile/seekerColumns");
  const db = new Client({ connectionString: process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres" });
  await db.connect();
  const asSeeker = async () => {
    await db.query("set local role authenticated");
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: seeker.id, role: "authenticated" })]);
  };
  try {
    await db.query("begin");
    // A table-wide SELECT grant overrides column revokes, so step 2 must drop
    // the table grant and grant back every column except the private ones.
    for (const [table, hidden] of Object.entries(PRIVATE_COLUMNS)) {
      const { rows } = await db.query(
        "select column_name from information_schema.columns where table_schema = 'public' and table_name = $1 and not (column_name = any($2))",
        [table, hidden],
      );
      await db.query(`revoke select on public.${table} from authenticated, anon`);
      await db.query(`grant select (${rows.map((r) => `"${r.column_name}"`).join(", ")}) on public.${table} to authenticated`);
    }
    await asSeeker();
    const own = await db.query(`select ${SEEKER_PUBLIC_COLUMNS} from public.job_seeker_profiles where profile_id = $1`, [seeker.id]);
    expect(own.rows).toHaveLength(1);
    const mine = await db.query("select * from public.my_private_details()");
    expect(mine.rows[0].phone).toBe("+971500000001");
    const names = await db.query("select full_name, avatar_url from public.profiles where id = $1", [seeker.id]);
    expect(names.rows).toHaveLength(1);
    await db.query("savepoint star");
    await expect(db.query("select * from public.job_seeker_profiles where profile_id = $1", [seeker.id])).rejects.toThrow(/permission denied/);
    await db.query("rollback to savepoint star");
  } finally {
    await db.query("rollback").catch(() => undefined);
    await db.end();
  }
});

it("nobody can read the private columns directly, not even the hiring company", async () => {
  for (const who of [seeker, hiring, stranger]) {
    expect((await who.client.from("profiles").select("email").limit(1)).error?.code).toBe("42501");
    for (const column of ["phone", "date_of_birth", "cv_url", "cv_file_name"]) {
      expect((await who.client.from("job_seeker_profiles").select(column).limit(1)).error?.code).toBe("42501");
    }
  }
  expect((await hiring.client.from("profiles").select("full_name").eq("id", seeker.id)).error).toBeNull();
});

it("candidate search still filters by age, without giving the birth date", async () => {
  const search = (f: Record<string, unknown>) => stranger.client.rpc("search_candidates", { p_filters: f });
  const { data: probe, error } = await search({});
  expect(error).toBeNull();
  expect(JSON.stringify(probe)).not.toContain("1990-01-02");
  const inRange = await stranger.client.rpc("seeker_age_between", { p_seeker: seeker.id, p_min: 30, p_max: 60 });
  const tooOld = await stranger.client.rpc("seeker_age_between", { p_seeker: seeker.id, p_min: 60, p_max: 70 });
  expect([inRange.data, tooOld.data]).toEqual([true, false]);
  expect((await search({ ageMin: 30, ageMax: 60 })).error).toBeNull();
  expect((await otherSeeker.client.rpc("seeker_age_between", { p_seeker: seeker.id, p_min: 1, p_max: 99 })).data).not.toBe(true);
});
