import { readFileSync, readdirSync, statSync } from "fs";
import { join } from "path";

/**
 * Contract checks that read the Edge Function sources as text.
 *
 * The functions are Deno modules with remote imports, so they cannot be
 * imported into this (Node, jest-expo) test run. Reading them as source still
 * catches the two mistakes that have actually taken features down in
 * production, and — unlike a test per function — it covers every function that
 * exists now and every one added later, without anybody remembering to add it.
 */

const FUNCTIONS_DIR = join(__dirname, "../../../../supabase/functions");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry: string) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return full.endsWith(".ts") ? [full] : [];
  });
}

const files = sourceFiles(FUNCTIONS_DIR);

it("finds the edge functions", () => {
  expect(files.length).toBeGreaterThan(15);
});

/**
 * The bug: `maxItems` in an output schema is rejected by the structured-output
 * API with a 400, which these functions return as a 500. Candidate Summary and
 * Interview Questions were both dead for a day; Offer Letter, the one schema
 * with no `maxItems`, carried on working, which is what made it look like a
 * single broken generator rather than a schema rule.
 *
 * `_shared/ai.ts` strips these at runtime, so this test is the second line: it
 * says so at review time, where the fix is free.
 */
const UNSUPPORTED = [
  "maxItems", "minItems", "uniqueItems",
  "minLength", "maxLength", "pattern",
  "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf",
  "minProperties", "maxProperties",
];

it.each(UNSUPPORTED)("no output schema uses the unsupported keyword %s", (keyword) => {
  const offenders = files.filter((file) => {
    // _shared/ai.ts names them all, to strip them.
    if (file.endsWith("_shared/ai.ts")) return false;
    const source = readFileSync(file, "utf8")
      // Comments explain the rule; they are not schemas.
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "");
    return new RegExp(`\\b${keyword}\\s*:`).test(source);
  });
  expect(offenders.map((f) => f.replace(FUNCTIONS_DIR, ""))).toEqual([]);
});

/**
 * The other bug: a function that answers with a plain-text body.
 *
 * `invoke()` gives the client only "Edge Function returned a non-2xx status
 * code" unless the body is our `{ error }` JSON, so a plain-text reason is a
 * reason the user never sees. Every function the app calls directly must answer
 * through `jsonResponse` — that is how "this candidate hasn't uploaded a CV" or
 * "only Basic can upgrade" gets onto the screen instead of being swallowed.
 *
 * The exceptions below are never called by the app: they are invoked by a
 * database trigger, by Stripe, or by a schedule, and nothing renders their
 * bodies. If one of them ever gains a caller in the app, take it off this list.
 */
const MACHINE_TO_MACHINE = [
  "/ai-embed-job/index.ts",
  "/ai-weekly-match/index.ts",
  // Job match emails: pg_cron, a mail app's one-click unsubscribe, and Resend.
  "/email-unsubscribe/index.ts",
  "/job-match-email/index.ts",
  // Called only by the external uptime monitor.
  "/ops-health/index.ts",
  "/resend-webhook/index.ts",
  "/send-email/index.ts",
  "/send-push/index.ts",
  "/stripe-webhook/index.ts",
];

it("every user-facing function answers with jsonResponse, never a bare Response body", () => {
  const offenders = files
    .filter((file) => file.endsWith("/index.ts"))
    .filter((file) => !MACHINE_TO_MACHINE.some((m) => file.endsWith(m)))
    .filter((file) => {
      const source = readFileSync(file, "utf8");
      // `new Response(null, ...)` is the CORS preflight, which has no body.
      return /new Response\((?!null)/.test(source);
    });
  expect(offenders.map((f) => f.replace(FUNCTIONS_DIR, ""))).toEqual([]);
});
