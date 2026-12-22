import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { JOB_COLUMNS, JOB_INTERNAL_COLUMNS } from "../job-columns";

const root = join(__dirname, "../../../..");

test("every jobs column is either sent to screens or marked internal", () => {
  const types = readFileSync(join(__dirname, "../database.types.ts"), "utf8");
  const row = types.match(/\n {6}jobs: \{\n {8}Row: \{\n([\s\S]*?)\n {8}\}/)![1]!;
  const columns = [...row.matchAll(/^ {10}(\w+)\??:/gm)].map((m) => m[1]!).sort();
  expect(columns.length).toBeGreaterThan(30);
  expect([...JOB_COLUMNS.split(", "), ...JOB_INTERNAL_COLUMNS].sort()).toEqual(columns);
});

test("the app never asks for every job column (that sends the 12 KB embedding per job)", () => {
  const files = execSync("git ls-files 'apps/mobile/src/**/*.ts' 'apps/mobile/src/**/*.tsx' 'apps/mobile/app/**/*.tsx'", { cwd: root, encoding: "utf8" })
    .trim().split("\n").filter((f) => !f.includes("__tests__"));
  expect(files.length).toBeGreaterThan(100);
  const wide = files.filter((f) => {
    const code = readFileSync(join(root, f), "utf8");
    return /from\("jobs"\)\s*\.select\(\s*["'`]\*(?!["'`],\s*\{[^}]*head)/.test(code) || /\bjobs\(\*/.test(code) || /["'`]\*, *(employer_profiles|applications)\(/.test(code);
  });
  expect(wide).toEqual([]);
});
