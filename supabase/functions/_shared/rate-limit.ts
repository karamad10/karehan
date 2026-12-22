// Shared rate limiter for Edge Functions (B6). Counts calls in Postgres
// (public.rate_limit_hit, service role only), so the limit holds across every
// function instance.
//
// Usage, right after the caller is known:
//   const limited = await rateLimit("ai-parse-intent", userId, LIMITS.aiDraft);
//   if (limited) return limited;
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "./http.ts";
import { adminClient } from "./supabase.ts";

export type Limit = { max: number; windowSeconds: number };

/** One place for the numbers, so they're easy to review and change. */
export const LIMITS = {
  /** AI writing help (job text, profile text, search parsing, replies). */
  aiDraft: { max: 30, windowSeconds: 3600 },
  /** Quick hire creates a job and messages candidates. */
  quickHire: { max: 10, windowSeconds: 3600 },
  /** Opening Stripe checkout. */
  checkout: { max: 10, windowSeconds: 3600 },
  /** Emails to one recipient (all kinds together). */
  emailPerRecipient: { max: 20, windowSeconds: 3600 },
  /** Push notifications to one recipient. */
  pushPerRecipient: { max: 60, windowSeconds: 3600 },
} satisfies Record<string, Limit>;

/**
 * Counts this call. Returns a ready 429 response when the caller is over the
 * limit, or null to carry on. If the counter itself fails, the call is allowed
 * (and logged): a database hiccup must not take every feature down.
 */
export async function rateLimit(
  bucket: string,
  key: string,
  limit: Limit,
  db: SupabaseClient = adminClient(),
): Promise<Response | null> {
  const { data, error } = await db.rpc("rate_limit_hit", {
    p_bucket: bucket,
    p_key: key,
    p_limit: limit.max,
    p_window_seconds: limit.windowSeconds,
  });
  if (error) {
    console.error(`rate-limit(${bucket}): counter failed, allowing`, error.message);
    return null;
  }
  if (data === true) return null;
  const retryAfter = limit.windowSeconds - (Math.floor(Date.now() / 1000) % limit.windowSeconds);
  return new Response(
    JSON.stringify({
      error: "rate_limited",
      message: "Too many requests. Please wait a little and try again.",
      message_ar: "طلبات كثيرة جدًا. يرجى الانتظار قليلًا ثم المحاولة مرة أخرى.",
      retryAfterSeconds: retryAfter,
    }),
    { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": String(retryAfter) } },
  );
}
