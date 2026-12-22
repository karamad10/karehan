import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@talentsouq/shared";
import { auditHeaders, type AuditActor } from "./auditContext";

/**
 * Service-role client. Pass the acting admin (`admin.audit` from requireAdmin)
 * whenever it changes data, so the audit log names them (B3). Reads may omit it.
 */
export function supabaseAdmin(actor?: AuditActor) {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: auditHeaders(actor) } },
  );
}
