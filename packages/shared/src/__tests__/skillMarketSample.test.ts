import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * The Talent supply card died on every load because its two PostgREST selects
 * embedded `job_seeker_skills(skills(name))` across 300 candidates, and the
 * `skills` SELECT policy is a three-table correlated EXISTS — so Postgres
 * evaluated it once per skill row: 159,714 inner scans, 10.8s, against an 8s
 * statement timeout.
 *
 * The aggregate lives in `skill_market_sample()` now. This guards the shape of
 * that decision rather than the SQL itself: the client must not go back to
 * embedding the candidate pool through PostgREST.
 */
const ROOT = join(__dirname, "../../../..");
const HOOK = join(ROOT, "apps/mobile/src/matches/useSkillMarket.ts");

const raw = readFileSync(HOOK, "utf8");
/** Comments explain the old query by name, so they are stripped before matching. */
const source = raw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

it("reads the market through the aggregate RPC", () => {
  expect(source).toContain('supabase.rpc("skill_market_sample"');
});

it("never embeds the candidate pool through PostgREST again", () => {
  // The exact embed that timed out, and the table it came from.
  expect(source).not.toMatch(/job_seeker_skills\(skills\(name\)\)/);
  expect(source).not.toMatch(/from\(["']job_seeker_profiles["']\)/);
});

it("keeps the counting in the pure, tested helper", () => {
  // The RPC deliberately returns the same per-record shape so this stays put.
  expect(source).toContain("computeSkillMarket(");
});

it("ships the migration that defines the function", () => {
  const migrations = readdirSync(join(ROOT, "supabase/migrations"));
  const file = migrations.find((f) => f.includes("skill_market_sample"));
  expect(file).toBeDefined();
  const sql = readFileSync(join(ROOT, "supabase/migrations", file!), "utf8");
  // Security definer is the whole point — and so is the org check that has to
  // come with it, since the definer bypasses the RLS that would have done it.
  expect(sql).toMatch(/security\s+definer/i);
  expect(sql).toContain("private.is_org_member(p_employer)");
  // It must never hand back anything that identifies a candidate.
  expect(sql).not.toMatch(/\bfull_name\b/);
  expect(sql).not.toMatch(/jsp\.profile_id\s+as/);
});
