// The health readings shared by ops-health (asked from outside) and ops-alert
// (run by our own schedule).
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type DatabaseLoad, databaseLoad, type Health, healthChecks, isUnread } from "./ops-health.ts";

/** Null when Supabase doesn't answer: a missing reading must not break the other checks. */
async function readDatabaseLoad(): Promise<DatabaseLoad | null> {
  try {
    const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/customer/v1/privileged/metrics`, {
      headers: { Authorization: `Basic ${btoa(`service_role:${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`)}` },
      signal: AbortSignal.timeout(5000),
    });
    return res.ok ? databaseLoad(await res.text()) : null;
  } catch {
    return null;
  }
}

export async function readHealth(admin: SupabaseClient) {
  const [{ data, error }, database] = await Promise.all([admin.rpc("ops_health"), readDatabaseLoad()]);
  const health = error ? null : (data as Health);
  return {
    checks: [
      { name: "Database health query", ok: !error, detail: "Database health query failed" },
      ...healthChecks(health, database),
    ],
    unread: (name: string) => isUnread(name, health, database),
    health: health && { ...health, database },
  };
}
