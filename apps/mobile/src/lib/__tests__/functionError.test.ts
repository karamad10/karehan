import { functionErrorMessage, isQuotaExhausted, quotaErrorMessage } from "../functionError";

it("reads the real message out of an edge function error body", () => {
  const error = { message: "Edge Function returned a non-2xx status code", context: { body: '{"error":"The AI Response Manager is a Premium feature"}' } };
  expect(functionErrorMessage(error)).toBe("The AI Response Manager is a Premium feature");
});

it("falls back to the error's own message when the body is not ours", () => {
  expect(functionErrorMessage({ message: "Network request failed" })).toBe("Network request failed");
  expect(functionErrorMessage(null, "nothing")).toBe("nothing");
});

it("recognises an exhausted allowance from the message or a 402", () => {
  expect(isQuotaExhausted({ message: "insufficient cv_view credits (3000 of 3000 used)" })).toBe(true);
  expect(isQuotaExhausted({ context: { status: 402 } })).toBe(true);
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
