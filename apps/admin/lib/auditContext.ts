import "server-only";
import { headers } from "next/headers";

/**
 * Who is acting, for the audit log (B3).
 *
 * The admin site writes with the service key, so database triggers can't see
 * which admin pressed the button. requireAdmin() returns this for the signed-in
 * admin; actions pass it to supabaseAdmin(admin.audit), which sends it as
 * x-audit-actor / x-audit-ip / x-audit-ua. The triggers trust those headers only
 * from the service role, which only our servers hold.
 */
export type AuditActor = { actorId: string; ip: string | null; userAgent: string | null };

/** Header values must be plain ASCII; keep them short. */
const ascii = (v: string | null | undefined) => (v ? v.replace(/[^\x20-\x7e]/g, "").slice(0, 300) || null : null);

export async function auditActor(userId: string): Promise<AuditActor> {
  try {
    const h = await headers();
    return { actorId: userId, ip: ascii(h.get("x-forwarded-for")?.split(",")[0]?.trim()), userAgent: ascii(h.get("user-agent")) };
  } catch {
    return { actorId: userId, ip: null, userAgent: null };
  }
}

export function auditHeaders(a?: AuditActor): Record<string, string> {
  if (!a) return {};
  const out: Record<string, string> = { "x-audit-actor": a.actorId };
  if (a.ip) out["x-audit-ip"] = a.ip;
  if (a.userAgent) out["x-audit-ua"] = a.userAgent;
  return out;
}
