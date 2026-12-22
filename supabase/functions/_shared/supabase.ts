// Shared Supabase client factories for the Edge Functions.
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

/** Service-role client — bypasses RLS. Use for trusted server-side writes. */
export function adminClient(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
}

/**
 * Resolve the caller's user id from their JWT (the incoming Authorization
 * header). Returns null when there's no valid session, or when the account is
 * suspended (its token stays valid until it expires). Use this to scope writes
 * to the caller's own row, then perform them with `adminClient()`.
 */
export async function userIdFromRequest(req: Request): Promise<string | null> {
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader) return null;
  const asUser = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data } = await asUser.auth.getUser();
  const id = data?.user?.id;
  if (!id) return null;
  const { data: profile } = await adminClient().from("profiles").select("status").eq("id", id).maybeSingle();
  return profile?.status === "suspended" ? null : id;
}

/**
 * A client that acts AS THE CALLER, carrying their JWT. Required for anything
 * that must resolve `auth.uid()` server-side or be filtered by RLS — notably
 * `consume_credit()`, whose whole purpose is to charge the caller's own
 * organization and to refuse when their role does not permit the action.
 * Never substitute `adminClient()` here: it bypasses both.
 */
/**
 * True when this request carries the service role, i.e. it came from a database
 * trigger, from pg_cron, or from another function — not from a signed-in user.
 *
 * Every caller below used to guard itself with `if (secret && header !== secret)
 * return 401`, which **fails open**: with the environment variable unset, the
 * check vanishes and the function is left wide open to any signed-in user. That
 * was not hypothetical. `AI_MATCH_SECRET` was never set, so anyone with an
 * account could run the platform-wide weekly matcher — an Anthropic call for
 * every opted-in user on the platform — as often as they liked. `send-email`
 * was one unset variable away from letting any account send arbitrary HTML from
 * the verified domain.
 *
 * The service-role token needs no setting up: the trigger already sends it and
 * the platform verifies its signature before the function runs (`verify_jwt`),
 * so the claims can be read here. An optional legacy header is still honoured
 * so nothing breaks while secrets are retired.
 */
export function isServiceRoleRequest(req: Request, legacy?: { header: string; env: string }): boolean {
  const bearer = (req.headers.get("Authorization") ?? "").replace("Bearer ", "").trim();
  if (!bearer) return false;

  // New-format secret keys (`sb_secret_…`) carry no claims and are compared to
  // the one the platform injects; legacy service-role JWTs carry a role claim.
  const injected = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (injected && bearer === injected) return true;

  const payload = bearer.split(".")[1];
  if (payload) {
    try {
      const claims = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
      if (claims?.role === "service_role") return true;
    } catch {
      // Not a JWT we can read. Fall through to the legacy header.
    }
  }

  if (legacy) {
    const expected = Deno.env.get(legacy.env);
    if (expected && req.headers.get(legacy.header) === expected) return true;
  }
  return false;
}

export function userClient(req: Request): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
}
