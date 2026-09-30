import { CREDIT_TYPES, creditLabel, type CreditType } from "@talentsouq/shared";
import { UserError } from "./userError";

/** The error's own `message`, or the fallback. Never touches the body. */
function plainMessage(error: unknown, fallback: string): string {
  const own = (error as { message?: unknown } | null)?.message;
  return typeof own === "string" && own.trim() ? own : fallback;
}

/** True for the `Response` that `FunctionsHttpError` carries on `.context`. */
function isResponse(value: unknown): value is Response {
  return !!value && typeof (value as Response).json === "function";
}

/**
 * Pull the real message out of a Supabase Edge Function error.
 *
 * `functions.invoke()` reports any non-2xx as the generic "Edge Function
 * returned a non-2xx status code" and puts the response on `error.context`.
 * That context is **the raw `Response` object** — not a plain `{ body }` bag,
 * which is what this used to assume. Reading `context.body` got a
 * `ReadableStream`, `JSON.parse` threw, and every call site fell through to the
 * generic message. So every one of our careful `{ error: "..." }` replies — "you
 * have not been charged", "this candidate hasn't uploaded a CV", "the Response
 * Manager is switched off" — reached the user as "Edge Function returned a
 * non-2xx status code" and nothing else.
 *
 * Reading a `Response` body is asynchronous, which is why this is a promise.
 * The body can also be consumed only once, so it is cloned first.
 */
export async function functionErrorMessage(
  error: unknown,
  fallback = "Please try again.",
): Promise<string> {
  if (!error) return fallback;

  const context = (error as { context?: unknown }).context;
  if (isResponse(context)) {
    try {
      const body = typeof context.clone === "function" ? context.clone() : context;
      const parsed = (await body.json()) as { error?: unknown } | null;
      const message = parsed?.error;
      if (typeof message === "string" && message.trim()) return message;
    } catch {
      // Not JSON, or the body was already read. Fall through.
    }
  }

  return plainMessage(error, fallback);
}

/**
 * True when a failure is "you have no allowance left" rather than a fault.
 *
 * `consume_credit()` raises with SQLSTATE check_violation and a message
 * containing "insufficient"; the edge functions translate that to HTTP 402.
 *
 * Deliberately synchronous: it is called during render (on a query's error) and
 * needs nothing from the response body — `Response.status` is enough, and a
 * failure raised by a database trigger carries the text on `message` already.
 */
export function isQuotaExhausted(error: unknown): boolean {
  if (/insufficient/i.test(plainMessage(error, ""))) return true;
  const status = (error as { context?: { status?: unknown } } | null)?.context?.status;
  return status === 402;
}

/**
 * Friendly copy for "you are out of allowance", or null when the failure is
 * something else.
 *
 * `consume_credit()` raises `insufficient cv_view credits (3000 of 3000 used)`.
 * That message reaches the user verbatim wherever a credit is charged by a
 * trigger rather than by an edge function — posting a job, or messaging a
 * candidate, where the charge is a side effect of the insert and there is no
 * function in between to translate it.
 */
export function quotaError(error: unknown): UserError | null {
  const match = /insufficient ([a-z_]+) credits/i.exec(plainMessage(error, ""));
  if (!match) return null;
  const type = match[1] as CreditType;
  if (!(CREDIT_TYPES as readonly string[]).includes(type)) {
    return new UserError("You have used your whole allowance for this period. Upgrade your package or wait for it to reset.");
  }
  return new UserError(
    "Your {credit} allowance is used up for this period. Upgrade your package or wait for it to reset.",
    { credit: creditLabel(type) },
    ["credit"],
  );
}

/** `quotaError` as an English sentence, for logs and for callers that only need to know. */
export function quotaErrorMessage(error: unknown): string | null {
  return quotaError(error)?.message ?? null;
}
