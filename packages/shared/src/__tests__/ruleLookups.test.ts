import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * A SELECT rule that calls one of these with a column runs it for every row: with
 * 10,000 jobs the feed took 0.8 s and the app failed at a tenth of launch load
 * (B9). Use the set version, `column in (select private.my_…())`, which is looked
 * up once per request.
 */
const PER_ROW: Record<string, string> = {
  is_org_member: "in (select private.my_org_ids())",
  can_access_job: "in (select private.my_accessible_job_ids())",
  has_applied: "in (select private.my_applied_job_ids())",
  demo_visible: "not in (select private.hidden_demo_ids())",
};
const FIRST = "20261223090000";
const dir = join(__dirname, "../../../../supabase/migrations");

const perRow = (sql: string) =>
  sql.replace(/--.*$/gm, "").split(";")
    .filter((s) => /\b(create|alter)\s+policy\b/i.test(s) && !/\bfor\s+(insert|update|delete|all)\b/i.test(s) && !/\bwith\s+check\b/i.test(s))
    .flatMap((s) => Object.keys(PER_ROW).filter((f) => s.includes(`private.${f}(`)).map((f) => `${f} → ${PER_ROW[f]}`));

test("new read rules look their facts up once per request", () => {
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql") && f >= FIRST);
  expect(files.length).toBeGreaterThan(0);
  expect(files.flatMap((f) => perRow(readFileSync(join(dir, f), "utf8")).map((p) => `${f}: ${p}`))).toEqual([]);
});

test("the check notices a per-row rule", () => {
  expect(perRow(`create policy "x" on public.jobs for select using (private.is_org_member(employer_id));`)).toHaveLength(1);
  expect(perRow(`create policy "x" on public.jobs for update using (private.is_org_member(employer_id));`)).toHaveLength(0);
});
