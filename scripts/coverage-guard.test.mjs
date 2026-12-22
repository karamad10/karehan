import { test } from "node:test";
import assert from "node:assert/strict";
import { check, parseInventory } from "./coverage-guard.mjs";

const inv = parseInventory(`
edge_functions:
  "cv-access":
    - scripts/coverage-guard.mjs
  "old-fn":
    - scripts/coverage-guard.mjs
  "ai-run-match":
    pending: waiting
  "broken":
    - does/not/exist.test.ts
`);

test("flags a missing entry, a missing file and a removed surface; counts pending", () => {
  const { problems, pending } = check({ edge_functions: ["cv-access", "ai-run-match", "broken", "new-fn"] }, inv);
  assert.deepEqual(pending, ["edge_functions: ai-run-match (waiting)"]);
  assert.ok(problems.some((p) => p.includes('"new-fn" has no entry')));
  assert.ok(problems.some((p) => p.includes("does/not/exist.test.ts")));
  assert.ok(problems.some((p) => p.includes('"old-fn" is listed but no longer exists')));
  assert.equal(problems.length, 3);
});

test("rejects lines it can't read", () => {
  assert.throws(() => parseInventory("tables:\n  bad line here\n"), /can't read/);
});
