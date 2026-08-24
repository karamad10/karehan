// Shared Supabase client factories for the Edge Functions.
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

/** Service-role client — bypasses RLS. Use for trusted server-side writes. */
export function adminClient(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
}

/**
 * Resolve the caller's user id from their JWT (the incoming Authorization
 * header). Returns null when there's no valid session. Use this to scope writes
 * to the caller's own row, then perform them with `adminClient()`.
 */
export async function userIdFromRequest(req: Request): Promise<string | null> {
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader) return null;
  const asUser = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data } = await asUser.auth.getUser();
  return data?.user?.id ?? null;
}
