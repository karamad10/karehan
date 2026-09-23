// Resolving "which organization is this caller acting for".
//
// Every employer-side row — jobs, applications, credits, and the subscription
// itself — is keyed on the ORGANIZATION, and an organization's id is the
// founder's profile id (20260829130000_organizations.sql). For the founder the
// two are the same value, which is why using `user.id` as the employer id
// worked right up until the bundles started selling 2 and 4 seats: an invited
// admin would have bought a subscription against their own profile id, which
// is not an organization and not what their colleagues read.
//
// Mirrors private.current_org() in SQL and useOrganization() in the app. The
// service role has no auth.uid(), so the SQL helper cannot be reused here.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

export type OrgContext = { orgId: string; role: string };

export async function currentOrg(
  admin: SupabaseClient,
  userId: string,
): Promise<OrgContext | null> {
  const { data } = await admin
    .from("organization_members")
    .select("organization_id, role, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });
  const rows = (data ?? []) as { organization_id: string; role: string }[];
  // Prefer the org that IS the caller's own profile, else the earliest joined.
  const active = rows.find((r) => r.organization_id === userId) ?? rows[0];
  return active ? { orgId: active.organization_id, role: active.role } : null;
}

/** Reads the same `role_permissions` table RLS enforces against. */
export async function hasOrgPermission(
  admin: SupabaseClient,
  role: string,
  permission: string,
): Promise<boolean> {
  const { data } = await admin
    .from("role_permissions")
    .select("permission")
    .eq("role", role)
    .eq("permission", permission)
    .maybeSingle();
  return !!data;
}

export type BillingOrg = { ok: true; orgId: string } | { ok: false; response: Response };

/**
 * The organization a billing action applies to, refusing callers who may not
 * spend the company's money. Owner and admin hold `org.manage_billing`; a
 * recruiter, hiring manager or viewer does not.
 */
export async function billingOrgFor(
  admin: SupabaseClient,
  userId: string,
): Promise<BillingOrg> {
  const org = await currentOrg(admin, userId);
  if (!org) {
    return { ok: false, response: new Response("not a member of any organization", { status: 403 }) };
  }
  if (!(await hasOrgPermission(admin, org.role, "org.manage_billing"))) {
    return { ok: false, response: new Response("not allowed to manage billing", { status: 403 }) };
  }
  return { ok: true, orgId: org.orgId };
}
