import { useQuery, useQueryClient } from "@tanstack/react-query";
import { can, type OrgPermission, type OrgRole } from "@talentsouq/shared";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";

export type OrgMember = {
  user_id: string;
  role: OrgRole;
  created_at: string;
  full_name: string | null;
  avatar_url: string | null;
  email: string | null;
};

export type OrgInvite = {
  id: string;
  email: string;
  role: OrgRole;
  created_at: string;
  expires_at: string;
};

/**
 * The caller's organization membership (spec Section 9).
 *
 * `role` drives what the UI offers. It is NOT what decides access — every
 * permission is enforced again by RLS in the database (see
 * supabase/migrations/20260829130000_organizations.sql). Hiding a button is a
 * courtesy; the server is the gate.
 */
export function useOrganization() {
  const { userId } = useAuth();
  const uid = userId ?? undefined;
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["organization", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("organization_members")
        .select("organization_id, role, created_at")
        .eq("user_id", uid!)
        .order("created_at", { ascending: true });
      if (error) throw error;
      const rows = data ?? [];
      // Mirrors private.current_org(): prefer the org that is the caller's own
      // employer profile, else the earliest one they joined.
      const own = rows.find((r) => r.organization_id === uid);
      const active = own ?? rows[0];
      return {
        organizationId: (active?.organization_id ?? null) as string | null,
        role: (active?.role ?? null) as OrgRole | null,
        memberships: rows.length,
      };
    },
  });

  const role = query.data?.role ?? null;
  const organizationId = query.data?.organizationId ?? null;

  return {
    ...query,
    organizationId,
    role,
    /** UI gating only — never the authority. */
    allows: (permission: OrgPermission) => can(role, permission),
    invalidate: () => qc.invalidateQueries({ queryKey: ["organization", uid] }),
  };
}

/** The member roster + pending invitations, for the Users & Permissions screen. */
export function useOrgMembers() {
  const { organizationId } = useOrganization();
  const qc = useQueryClient();

  const members = useQuery({
    queryKey: ["org-members", organizationId],
    enabled: !!organizationId,
    queryFn: async (): Promise<OrgMember[]> => {
      const [{ data, error }, { data: emails }] = await Promise.all([
        supabase
          .from("organization_members")
          .select("user_id, role, created_at, profiles(full_name, avatar_url)")
          .eq("organization_id", organizationId!)
          .order("created_at", { ascending: true }),
        // Emails only through this RPC (members of your own company).
        supabase.rpc("org_member_emails", { p_org: organizationId! }),
      ]);
      if (error) throw error;
      const emailOf = new Map((emails ?? []).map((e) => [e.user_id, e.email]));
      return (data ?? []).map((m: any) => ({
        user_id: m.user_id,
        role: m.role,
        created_at: m.created_at,
        full_name: m.profiles?.full_name ?? null,
        avatar_url: m.profiles?.avatar_url ?? null,
        email: emailOf.get(m.user_id) ?? null,
      }));
    },
  });

  const invites = useQuery({
    queryKey: ["org-invites", organizationId],
    enabled: !!organizationId,
    queryFn: async (): Promise<OrgInvite[]> => {
      const { data, error } = await supabase
        .from("organization_invites")
        .select("id, email, role, created_at, expires_at")
        .eq("organization_id", organizationId!)
        .is("accepted_at", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as OrgInvite[];
    },
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["org-members", organizationId] });
    qc.invalidateQueries({ queryKey: ["org-invites", organizationId] });
  };

  async function invite(email: string, role: OrgRole) {
    if (!organizationId) throw new Error("No organization.");
    const { error } = await supabase.from("organization_invites").insert({
      organization_id: organizationId,
      email: email.trim().toLowerCase(),
      role,
    });
    if (error) throw error;
    invalidate();
  }

  async function revokeInvite(id: string) {
    const { error } = await supabase.from("organization_invites").delete().eq("id", id);
    if (error) throw error;
    invalidate();
  }

  async function setRole(userId: string, role: OrgRole) {
    if (!organizationId) throw new Error("No organization.");
    const { error } = await supabase
      .from("organization_members")
      .update({ role })
      .eq("organization_id", organizationId)
      .eq("user_id", userId);
    if (error) throw error;
    invalidate();
  }

  async function removeMember(userId: string) {
    if (!organizationId) throw new Error("No organization.");
    const { error } = await supabase
      .from("organization_members")
      .delete()
      .eq("organization_id", organizationId)
      .eq("user_id", userId);
    if (error) throw error;
    invalidate();
  }

  return {
    members: members.data ?? [],
    invites: invites.data ?? [],
    isLoading: members.isLoading || invites.isLoading,
    isError: members.isError || invites.isError,
    isRefetching: members.isRefetching || invites.isRefetching,
    refetch: () => { members.refetch(); invites.refetch(); },
    invite, revokeInvite, setRole, removeMember, invalidate,
  };
}
