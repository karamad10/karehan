import { test } from "node:test";
import assert from "node:assert/strict";
import { changedFiles, isCode, isTest, verdict } from "./tests-included.mjs";

test("code without a test fails", () => {
  assert.match(verdict(["apps/mobile/app/(employer)/post-job.tsx"]), /changes code but no tests/);
  assert.match(verdict(["supabase/migrations/20261222190000_x.sql"]), /changes code but no tests/);
});

test("code with any test passes", () => {
  assert.equal(verdict(["supabase/functions/cv-match/index.ts", "supabase/tests/functions/cv-match.contract.test.ts"]), null);
  assert.equal(verdict(["apps/admin/app/(dashboard)/jobs/page.tsx", "apps/admin/e2e/admin-actions.spec.ts"]), null);
  assert.equal(verdict(["apps/mobile/src/ui/Button.tsx", "apps/mobile/e2e/maestro/seeker/apply.yaml"]), null);
});

test("docs, config, translations and generated types alone need no test", () => {
  assert.equal(verdict(["docs/legal/how-our-ai-works.md", "README.md", ".github/workflows/ci.yml"]), null);
  assert.equal(verdict(["apps/mobile/src/i18n/translations.ts", "packages/shared/src/database.types.ts"]), null);
});

test("the no-tests-needed label skips the check", () => {
  assert.equal(verdict(["apps/mobile/src/ui/Button.tsx"], ["no-tests-needed"]), null);
});

test("test files are never counted as code", () => {
  assert.equal(isCode("supabase/functions/_shared/ai-guard.test.ts"), false);
  assert.equal(isTest("supabase/functions/_shared/ai-guard.test.ts"), true);
  assert.equal(isCode("supabase/functions/_shared/ai-guard.ts"), true);
});

test("deleting a test doesn't count as including one", () => {
  const files = changedFiles("M\tscripts/a.mjs\nD\tscripts/a.test.mjs\n");
  assert.deepEqual(files, ["scripts/a.mjs"]);
  assert.notEqual(verdict(files), null);
  assert.equal(verdict(changedFiles("M\tscripts/a.mjs\nA\tscripts/a.test.mjs\n")), null);
});
