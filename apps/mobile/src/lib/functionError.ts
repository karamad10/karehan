import { CREDIT_TYPES, creditLabel, type CreditType } from "@talentsouq/shared";

/**
 * Pull the real message out of a Supabase Edge Function error.
 *
 * `functions.invoke()` reports any non-2xx as the generic "Edge Function
 * returned a non-2xx status code" and puts the actual response body on
 * `error.context`. Our functions answer with `{ error: "..." }` — the quota
 * messages especially ("You've used every CV view…") — so without this the user
 * is told nothing useful at exactly the moment they most need to know why.
 */
export function functionErrorMessage(error: unknown, fallback = "Please try again."): string {
  if (!error) return fallback;

  const detail = (error as { context?: { body?: unknown } })?.context?.body;
  try {
    const parsed = typeof detail === "string" ? JSON.parse(detail) : detail;
    const message = (parsed as { error?: unknown } | null)?.error;
    if (typeof message === "string" && message.trim()) return message;
  } catch {
    // Body was not JSON — fall through to the error's own message.
  }

  const own = (error as { message?: unknown })?.message;
  return typeof own === "string" && own.trim() ? own : fallback;
}

/**
 * True when a failure is "you have no allowance left" rather than a fault.
 *
 * `consume_credit()` raises with SQLSTATE check_violation and a message
 * containing "insufficient"; the edge functions translate that to HTTP 402.
 */
export function isQuotaExhausted(error: unknown): boolean {
  const message = functionErrorMessage(error, "");
  if (/insufficient/i.test(message)) return true;
  const status = (error as { context?: { status?: unknown } })?.context?.status;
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
export function quotaErrorMessage(error: unknown): string | null {
  const raw = functionErrorMessage(error, "");
  const match = /insufficient ([a-z_]+) credits/i.exec(raw);
  if (!match) return null;
  const type = match[1] as CreditType;
  if (!(CREDIT_TYPES as readonly string[]).includes(type)) {
    return "You have used your whole allowance for this period. Upgrade your package or wait for it to reset.";
  }
  return `Your ${creditLabel(type)} allowance is used up for this period. Upgrade your package or wait for it to reset.`;
}
