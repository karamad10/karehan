// Run: node --test supabase/functions/_shared/paging.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { fetchAllPages } from "./paging.ts";

/** A fake table of `n` rows that, like PostgREST, never returns more than 1,000 at once. */
const table = (n: number) => {
  const calls: [number, number][] = [];
  const fetchPage = async (from: number, to: number) => {
    calls.push([from, to]);
    const end = Math.min(to + 1, n, from + 1000);
    return { data: Array.from({ length: Math.max(0, end - from) }, (_, i) => from + i), error: null };
  };
  return { calls, fetchPage };
};

test("reads past the first 1,000 rows", async () => {
  const t = table(2500);
  const rows = await fetchAllPages(t.fetchPage);
  assert.equal(rows.length, 2500);
  assert.deepEqual(rows.slice(998, 1002), [998, 999, 1000, 1001]);
  assert.deepEqual(t.calls, [[0, 999], [1000, 1999], [2000, 2999]]);
});

test("one request when the table is small, and none wasted on an exact page", async () => {
  assert.equal((await fetchAllPages(table(40).fetchPage)).length, 40);
  const t = table(1000);
  assert.equal((await fetchAllPages(t.fetchPage)).length, 1000);
  assert.equal(t.calls.length, 2); // the second, empty page proves it was the end
});

test("stops at max", async () => {
  const t = table(50_000);
  const rows = await fetchAllPages(t.fetchPage, { max: 2500 });
  assert.equal(rows.length, 2500);
  assert.deepEqual(t.calls.at(-1), [2000, 2499]);
});

test("an error is thrown, not swallowed", async () => {
  await assert.rejects(fetchAllPages(async () => ({ data: null, error: new Error("boom") })), /boom/);
});
