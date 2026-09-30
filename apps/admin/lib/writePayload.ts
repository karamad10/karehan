import type { Database } from "@talentsouq/shared";

type Tables = Database["public"]["Tables"];

/**
 * Types a write payload for the RLS-scoped cookie client.
 *
 * `@supabase/ssr@0.5.2` predates the postgrest-js generics shipped in the
 * installed `@supabase/supabase-js`, so `createServerClient<Database>(…)
 * .update(…)` resolves its payload parameter to `never` and rejects every
 * write. `createClient<Database>` — what `supabaseAdmin()` uses — is
 * unaffected, which is why this never surfaced: no existing code writes
 * through the cookie client.
 *
 * The alternative would be to write via the service-role client, but that
 * removes RLS as the tenant boundary for the employer console, where it is
 * the thing keeping one company out of another company's data. So the payload
 * is checked against the generated table types here and the cast is confined
 * to this one file.
 *
 * Delete this and inline the object literals once `@supabase/ssr` is upgraded
 * (apps/web in the TalentSouq-ui repo already runs ^0.12).
 */
export function payload<T extends keyof Tables>(values: Tables[T]["Insert"] | Tables[T]["Update"]) {
  return values as never;
}

type Functions = Database["public"]["Functions"];

/** The same workaround for `.rpc(name, args)`, whose args also resolve to `never` on the cookie client. */
export function rpcArgs<F extends keyof Functions>(_name: F, values: Functions[F]["Args"]) {
  return values as never;
}
