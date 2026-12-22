import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabaseServer } from "./supabaseServer";
import { auditActor, type AuditActor } from "./auditContext";

/**
 * Admin roles (B2). owner > operations > viewer.
 * - owner: everything, including settings, maintenance, announcements, testers, test data
 * - operations: people, jobs, reports, skills (moderation)
 * - viewer: can open pages, can't change anything
 */
export type AdminRole = "owner" | "operations" | "viewer";

const RANK: Record<AdminRole, number> = { viewer: 0, operations: 1, owner: 2 };

export function hasAdminRole(role: AdminRole, min: AdminRole) {
  return RANK[role] >= RANK[min];
}

export type AdminUser = User & { adminRole: AdminRole; audit: AuditActor };

/**
 * The one gate for the admin site. Every admin page and server action calls it.
 *
 * 1. Signed in, with profiles.role = admin.
 * 2. Two-factor done for this session (aal2). An admin without an
 *    authenticator app is sent to set one up; one with an app is asked for
 *    the code. A stolen password alone gets nowhere.
 * 3. The admin's role is at least `min`. Pages and actions for owners only
 *    pass "owner"; anything that changes data passes at least "operations".
 */
export async function requireAdmin(min: AdminRole = "viewer"): Promise<AdminUser> {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, admin_role")
    .eq("id", user.id)
    .single<{ role: string; admin_role: AdminRole | null }>();
  // Both are set by hand on the server. An account with only one of them was not
  // made into an admin by us, so it gets nothing, not even read access.
  if (profile?.role !== "admin" || !profile.admin_role) redirect("/login?error=forbidden");

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== "aal2") {
    redirect(aal?.nextLevel === "aal2" ? "/login/verify" : "/login/setup-2fa");
  }

  const adminRole: AdminRole = profile.admin_role;
  if (!hasAdminRole(adminRole, min)) redirect("/?error=role");
  return Object.assign(user, { adminRole, audit: await auditActor(user.id) });
}
