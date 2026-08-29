import {
  ORG_ROLES, ORG_PERMISSIONS, can, permissionsFor, roleLabel,
  isJobScoped, assignableRoles,
} from "../org-roles";

it("defines the five roles from the spec", () => {
  expect(ORG_ROLES).toEqual(["owner", "admin", "recruiter", "hiring_manager", "viewer"]);
});

it("gives the owner every permission", () => {
  for (const p of ORG_PERMISSIONS) expect(can("owner", p)).toBe(true);
});

it("withholds only org.delete from an admin", () => {
  const missing = ORG_PERMISSIONS.filter((p) => !can("admin", p));
  expect(missing).toEqual(["org.delete"]);
});

it("keeps members and billing away from a recruiter", () => {
  expect(can("recruiter", "jobs.create")).toBe(true);
  expect(can("recruiter", "org.manage_members")).toBe(false);
  expect(can("recruiter", "org.manage_billing")).toBe(false);
});

it("limits a hiring manager to candidate decisions", () => {
  expect(can("hiring_manager", "applications.update")).toBe(true);
  expect(can("hiring_manager", "interviews.manage")).toBe(true);
  expect(can("hiring_manager", "jobs.create")).toBe(false);
  expect(can("hiring_manager", "candidates.search")).toBe(false);
});

it("makes a viewer read-only", () => {
  expect(permissionsFor("viewer")).toEqual(["applications.view"]);
  expect(can("viewer", "applications.update")).toBe(false);
});

it("denies everything when the role is unknown", () => {
  expect(can(null, "applications.view")).toBe(false);
  expect(can(undefined, "jobs.create")).toBe(false);
});

it("scopes only the hiring manager to assigned jobs", () => {
  expect(ORG_ROLES.filter(isJobScoped)).toEqual(["hiring_manager"]);
});

it("lets only an owner mint another owner", () => {
  expect(assignableRoles("owner")).toContain("owner");
  expect(assignableRoles("admin")).not.toContain("owner");
  expect(assignableRoles("recruiter")).toEqual([]);
  expect(assignableRoles(null)).toEqual([]);
});

it("labels every role", () => {
  for (const r of ORG_ROLES) expect(roleLabel(r).length).toBeGreaterThan(0);
});
