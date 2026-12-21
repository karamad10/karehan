import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Call a Postgres function as the signed-in user. @supabase/ssr 0.5 drops the
 * argument types of `rpc`, so this keeps one typed door for the employer pages.
 */
export async function callRpc<T>(client: unknown, fn: string, args: Record<string, unknown>): Promise<T[]> {
  const { data, error } = await (client as SupabaseClient).rpc(fn, args);
  if (error) throw error;
  return (data ?? []) as T[];
}
