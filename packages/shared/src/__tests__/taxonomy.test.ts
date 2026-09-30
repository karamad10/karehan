import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { SEEDED_JOB_CATEGORIES, SEEDED_LANGUAGES } from "../taxonomy";

const MIGRATIONS = join(__dirname, "../../../../supabase/migrations");
const sql = readdirSync(MIGRATIONS)
  .filter((f) => f.endsWith(".sql"))
  .map((f) => readFileSync(join(MIGRATIONS, f), "utf8"))
  .join("\n");

/** Every `('Name','name')` pair in `insert into public.<table> (name, name_normalized) values …`. */
function seeded(table: string): string[] {
  const out: string[] = [];
  const re = new RegExp(`insert into public\\.${table} \\(name, name_normalized\\) values([\\s\\S]*?);`, "gi");
  for (const m of sql.matchAll(re)) {
    for (const pair of m[1]!.matchAll(/\('((?:[^']|'')+)',\s*'(?:[^']|'')+'\)/g)) out.push(pair[1]!.replace(/''/g, "'"));
  }
  return out;
}

it("mirrors the seeded job categories", () => {
  expect([...SEEDED_JOB_CATEGORIES].sort()).toEqual(seeded("job_categories").sort());
});

it("mirrors the seeded languages", () => {
  expect([...SEEDED_LANGUAGES].sort()).toEqual(seeded("languages").sort());
});
