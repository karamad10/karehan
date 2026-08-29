/**
 * Users & Permissions (docs/specs/employer-mobile-app.md, Section 9).
 *
 * ⚠ This file is a MIRROR, not the authority. The real permission matrix lives
 * in `public.role_permissions` and is enforced by RLS — see
 * supabase/migrations/20260829130000_organizations.sql. Use these helpers to
 * decide what to *show*; never to decide what to *allow*. If the two ever
 * disagree, the database wins and the user sees an error instead of a
 * silently-failing button.
 */
export const ORG_ROLES = ["owner", "admin", "recruiter", "hiring_manager", "viewer"] as const;
export type OrgRole = (typeof ORG_ROLES)[number];

export const ORG_PERMISSIONS = [
  "org.manage_members",
  "org.manage_billing",
  "org.delete",
  "jobs.create",
  "jobs.edit",
  "jobs.delete",
  "applications.view",
  "applications.update",
  "interviews.manage",
  "candidates.search",
  "branding.manage",
  "assessments.manage",
  "ai.use",
] as const;
export type OrgPermission = (typeof ORG_PERMISSIONS)[number];

const MATRIX: Record<OrgRole, readonly OrgPermission[]> = {
  owner: [...ORG_PERMISSIONS],
  admin: ORG_PERMISSIONS.filter((p) => p !== "org.delete"),
  recruiter: [
    "jobs.create", "jobs.edit",
    "applications.view", "applications.update",
    "interviews.manage", "candidates.search",
    "assessments.manage", "ai.use",
  ],
  hiring_manager: ["applications.view", "applications.update", "interviews.manage"],
  viewer: ["applications.view"],
};

export function can(role: OrgRole | null | undefined, permission: OrgPermission): boolean {
  if (!role) return false;
  return MATRIX[role].includes(permission);
}

export function permissionsFor(role: OrgRole): readonly OrgPermission[] {
  return MATRIX[role];
}

export function roleLabel(role: OrgRole): string {
  switch (role) {
    case "owner": return "Owner";
    case "admin": return "Admin";
    case "recruiter": return "Recruiter";
    case "hiring_manager": return "Hiring Manager";
    case "viewer": return "Viewer";
  }
}

export function roleDescription(role: OrgRole): string {
  switch (role) {
    case "owner": return "Full access, including billing and deleting the organization.";
    case "admin": return "Everything except deleting the organization.";
    case "recruiter": return "Posts jobs, searches candidates, and runs the hiring process.";
    case "hiring_manager": return "Reviews candidates and interviews for assigned jobs only.";
    case "viewer": return "Read-only access to applicants.";
  }
}

/**
 * Roles that see only the jobs they are assigned to, rather than everything the
 * organization has posted. Mirrors the narrowing in `private.can_access_job()`.
 */
export function isJobScoped(role: OrgRole): boolean {
  return role === "hiring_manager";
}

/** Roles a member with `org.manage_members` may hand out. Only an owner mints an owner. */
export function assignableRoles(actorRole: OrgRole | null | undefined): readonly OrgRole[] {
  if (actorRole === "owner") return ORG_ROLES;
  if (actorRole === "admin") return ORG_ROLES.filter((r) => r !== "owner");
  return [];
}
