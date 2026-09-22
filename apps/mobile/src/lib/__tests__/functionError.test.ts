import { functionErrorMessage, isQuotaExhausted, quotaErrorMessage } from "../functionError";

/**
 * These tests exist because the previous ones passed while the code was broken.
 *
 * They asserted against `{ context: { body: '{"error":"..."}' } }` — a shape
 * invented to match the implementation. What `functions.invoke()` actually
 * throws is a `FunctionsHttpError` whose `context` is the raw `Response`. So
 * the helper never once read a real body in production, and every edge-function
 * failure reached the user as "Edge Function returned a non-2xx status code".
 *
 * Everything below therefore builds a genuine `Response`, the way the library
 * does. If that stops being the shape, these fail — which is the entire point.
 */
function httpError(status: number, body: unknown) {
  return {
    name: "FunctionsHttpError",
    message: "Edge Function returned a non-2xx status code",
    context: new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  };
}

it("reads the real message out of an edge function's response body", async () => {
  await expect(functionErrorMessage(httpError(403, { error: "The AI Response Manager is a Premium feature" })))
    .resolves.toBe("The AI Response Manager is a Premium feature");

  await expect(functionErrorMessage(httpError(404, { error: "This candidate hasn't uploaded a CV yet. You have not been charged." })))
    .resolves.toBe("This candidate hasn't uploaded a CV yet. You have not been charged.");
});

// The body of a Response can be read once. Reading it must not stop a second
// caller (a retry, or isQuotaExhausted running first) from getting an answer.
it("can be read more than once", async () => {
  const error = httpError(402, { error: "insufficient cv_view credits (3000 of 3000 used)" });
  await expect(functionErrorMessage(error)).resolves.toMatch(/insufficient/);
  await expect(functionErrorMessage(error)).resolves.toMatch(/insufficient/);
});

it("falls back to the error's own message when the body is not ours", async () => {
  const notJson = {
    message: "Edge Function returned a non-2xx status code",
    context: new Response("<html>502 Bad Gateway</html>", { status: 502 }),
  };
  await expect(functionErrorMessage(notJson)).resolves.toBe("Edge Function returned a non-2xx status code");

  await expect(functionErrorMessage({ message: "Network request failed" })).resolves.toBe("Network request failed");
  await expect(functionErrorMessage(null, "nothing")).resolves.toBe("nothing");
});

it("recognises an exhausted allowance from the message or a 402, without reading the body", () => {
  // Synchronous on purpose: it is called during render, on a query's error.
  expect(isQuotaExhausted({ message: "insufficient cv_view credits (3000 of 3000 used)" })).toBe(true);
  expect(isQuotaExhausted(httpError(402, { error: "out" }))).toBe(true);
  expect(isQuotaExhausted(httpError(404, { error: "no CV" }))).toBe(false);
  expect(isQuotaExhausted({ message: "network" })).toBe(false);
});

// Posting a job and messaging a candidate both spend a credit inside a trigger,
// so the raw `insufficient job credits (25 of 25 used)` reached the user.
it("translates a raw consume_credit failure into copy a customer can act on", () => {
  expect(quotaErrorMessage({ message: "insufficient job credits (25 of 25 used)" }))
    .toMatch(/job postings allowance is used up/i);
  expect(quotaErrorMessage({ message: "insufficient outreach_email credits (7500 of 7500 used)" }))
    .toMatch(/candidate outreach emails allowance is used up/i);
});

it("leaves every other failure alone", () => {
  expect(quotaErrorMessage({ message: "duplicate key value violates unique constraint" })).toBeNull();
  expect(quotaErrorMessage(null)).toBeNull();
});
