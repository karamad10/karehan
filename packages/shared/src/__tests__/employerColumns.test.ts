import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { EMPLOYER_PRIVATE_COLUMNS, EMPLOYER_PUBLIC_COLUMNS } from "../employer-columns";

/**
 * Every employer_profiles column must be classified. A new column is not
 * readable by signed-in users until it is granted, so an unclassified column
 * is either a silent "permission denied" in the app or a leak waiting to be
 * granted without thought. This fails until it is placed in one list, and the
 * public list must match the migration's GRANT exactly.
 */
const types = readFileSync(join(__dirname, "../database.types.ts"), "utf8");
const row = /\n      employer_profiles: \{\n        Row: \{\n([\s\S]*?)\n        \}/.exec(types)![1]!;
const columns = [...row.matchAll(/^\s{10}(\w+):/gm)].map((m) => m[1]!).sort();

const migrations = join(__dirname, "../../../../supabase/migrations");
const sql = readFileSync(join(migrations, readdirSync(migrations).find((f) => f.endsWith("_employer_private_columns.sql"))!), "utf8");
const granted = /grant select \(([\s\S]*?)\) on public\.employer_profiles to authenticated/.exec(sql)![1]!
  .split(",")
  .map((c) => c.trim())
  .filter(Boolean)
  .sort();

it("classifies every employer_profiles column as public or private", () => {
  expect([...EMPLOYER_PUBLIC_COLUMNS, ...EMPLOYER_PRIVATE_COLUMNS].sort()).toEqual(columns);
});

it("grants exactly the public columns to signed-in users", () => {
  expect(granted).toEqual([...EMPLOYER_PUBLIC_COLUMNS].sort());
});
