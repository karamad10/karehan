import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import type { OrgPermission, OrgRole } from "@talentsouq/shared";
import { supabaseServer } from "./supabaseServer";

export type { OrgRole };

export type EmployerContext = {
  user: User;
  orgId: string;
  memberRole: OrgRole;
  /** Permission keys from `role_permissions` for `memberRole`, e.g. "org.manage_members". */
  permissions: Set<string>;
  /**
   * The `employer_profiles` row that represents the company. Resolved through the
   * organization's owner, not the signed-in user: an invited recruiter has no
   * employer profile of their own but must still see the company they work for.
   * Null only if the owner never completed employer onboarding.
   */
  employerProfileId: string | null;
  companyName: string;
};

/**
 * Gate for the employer console, mirroring `requireAdmin()`.
 *
 * Authority is organization membership, not `profiles.role`. An invited
 * recruiter or hiring manager may carry any profile role; what grants access
 * here is a row in `organization_members`, and what bounds it is that row's
 * role in `role_permissions`.
 */
export async function requireEmployer(): Promise<EmployerContext> {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: membership } = await supabase
    .from("organization_members")
    .select("organization_id, role")
    .eq("user_id", user.id)
    .maybeSingle<{ organization_id: string; role: OrgRole }>();

  if (!membership) {
    // Platform staff have no organization; send them back to their own panel
    // rather than to a login screen they are already past.
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single<{ role: string }>();
    redirect(profile?.role === "admin" ? "/" : "/login?error=forbidden");
  }

  const [{ data: perms }, { data: owner }] = await Promise.all([
    supabase.from("role_permissions").select("permission").eq("role", membership.role),
    supabase
      .from("organization_members")
      .select("user_id")
      .eq("organization_id", membership.organization_id)
      .eq("role", "owner")
      .maybeSingle<{ user_id: string }>(),
  ]);

  let employerProfileId: string | null = null;
  let companyName = "Your company";
  if (owner?.user_id) {
    const { data: employerProfile } = await supabase
      .from("employer_profiles")
      .select("profile_id, company_name")
      .eq("profile_id", owner.user_id)
      .maybeSingle<{ profile_id: string; company_name: string | null }>();
    employerProfileId = employerProfile?.profile_id ?? null;
    if (employerProfile?.company_name) companyName = employerProfile.company_name;
  }

  return {
    user,
    orgId: membership.organization_id,
    memberRole: membership.role,
    permissions: new Set((perms ?? []).map((p: { permission: string }) => p.permission)),
    employerProfileId,
    companyName,
  };
}

/** Hard-stop for a page or action the member's role does not cover. */
export function requirePermission(ctx: EmployerContext, permission: OrgPermission) {
  if (!ctx.permissions.has(permission)) redirect("/employer?error=forbidden");
}
