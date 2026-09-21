import type { AccountKind } from "@talentsouq/shared";

/**
 * Is the independent-recruiter tier open for sign-up?
 *
 * Off by default. The tier is fully built, but checkout throws
 * `missing Stripe price secret` until the three solo prices exist in Stripe and
 * are set as Supabase secrets — so advertising it before then would send people
 * to a checkout that cannot open. Flip it with an EAS env var:
 *
 *   EXPO_PUBLIC_SOLO_TIER=1
 *
 * A build-time flag rather than a server lookup on purpose: it gates a card on
 * the very first screen, before there is a session to ask the server with.
 */
export const SOLO_TIER_ENABLED = process.env.EXPO_PUBLIC_SOLO_TIER === "1";

/** What an employer account calls itself when nothing has been chosen yet. */
export const DEFAULT_ACCOUNT_KIND: AccountKind = "company";
