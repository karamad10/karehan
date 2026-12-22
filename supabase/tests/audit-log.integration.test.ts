import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { URL, SERVICE, wsOpts, makeUser, baseJob } from "./helpers";

/**
 * B3 · Audit log. Each admin or security action writes exactly one row that
 * names who did it, and nobody (the service role included) can change or
 * remove a row.
 */

const service = createClient(URL, SERVICE, wsOpts);

/** The admin site: service key plus the signed-in admin's id in x-audit-actor. */
function adminSite(adminId: string): SupabaseClient {
  return createClient(URL, SERVICE, { ...wsOpts, global: { headers: { "x-audit-actor": adminId, "x-audit-ip": "203.0.113.7", "x-audit-ua": "jest" } } });
}

async function rowsFor(targetId: string, action?: string) {
  let q = service.from("audit_log").select("*").eq("target_id", targetId).order("id");
  if (action) q = q.eq("action", action);
  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}

let adminId: string;
let site: SupabaseClient;

beforeAll(async () => {
  const a = await makeUser("job_seeker");
  await service.from("profiles").update({ role: "admin", admin_role: "operations" }).eq("id", a.id);
  adminId = a.id;
  site = adminSite(adminId);
});

it("suspend then reactivate: two rows naming the admin, with IP and device", async () => {
  const u = await makeUser("job_seeker");
  await site.from("profiles").update({ status: "suspended" }).eq("id", u.id);
  await site.from("profiles").update({ status: "active" }).eq("id", u.id);
  const rows = await rowsFor(u.id);
  expect(rows.map((r) => [r.action, r.actor_id, r.actor_role, r.ip, r.user_agent])).toEqual([
    ["user.suspended", adminId, "admin:operations", "203.0.113.7", "jest"],
    ["user.reactivated", adminId, "admin:operations", "203.0.113.7", "jest"],
  ]);
  expect(rows[0].before).toEqual({ status: "active" });
  expect(rows[0].after).toEqual({ status: "suspended" });
});

it("role and admin-role changes are logged; nothing personal is copied", async () => {
  const u = await makeUser("job_seeker");
  await site.from("profiles").update({ role: "admin", admin_role: "viewer" }).eq("id", u.id);
  const rows = await rowsFor(u.id);
  expect(rows.map((r) => r.action).sort()).toEqual(["admin.role_changed", "user.role_changed"]);
  expect(JSON.stringify(rows)).not.toContain("@");
});

it("employer verification: one row", async () => {
  const e = await makeUser("employer");
  await site.from("employer_profiles").update({ license_verified: true }).eq("profile_id", e.id);
  expect((await rowsFor(e.id)).map((r) => r.action)).toEqual(["employer.verified"]);
});

it("jobs: a moderator's hide and close are logged, the employer's own close is not", async () => {
  const e = await makeUser("employer");
  const { data: job } = await e.client.from("jobs").insert(baseJob(e.id)).select("id").single();
  await site.from("jobs").update({ hidden_by_admin: true, moderation_reason: "spam" }).eq("id", job!.id);
  await site.from("jobs").update({ status: "closed" }).eq("id", job!.id);
  await site.from("jobs").update({ status: "active" }).eq("id", job!.id);
  await e.client.from("jobs").update({ status: "paused" }).eq("id", job!.id);
  const rows = await rowsFor(job!.id);
  expect(rows.map((r) => r.action)).toEqual(["job.hidden", "job.status_changed", "job.status_changed"]);
  expect(rows[0].after).toEqual({ hidden_by_admin: true, reason: "spam" });
  expect(rows.every((r) => r.actor_id === adminId)).toBe(true);
});

it("a report decision: one row", async () => {
  const reporter = await makeUser("job_seeker");
  const e = await makeUser("employer");
  const { data: job } = await e.client.from("jobs").insert(baseJob(e.id)).select("id").single();
  const { data: report, error } = await service
    .from("content_reports")
    .insert({ reporter_id: reporter.id, target_type: "job", target_id: job!.id, reason: "spam" })
    .select("id")
    .single();
  if (error) throw error;
  await site.from("content_reports").update({ status: "dismissed", resolved_at: new Date().toISOString() }).eq("id", report!.id);
  expect((await rowsFor(report!.id)).map((r) => r.action)).toEqual(["report.dismissed"]);
});

it("an app setting change: one row with old and new value", async () => {
  const key = `audit_test_${Date.now()}`;
  await site.from("app_settings").insert({ key, value: { on: false } });
  await site.from("app_settings").update({ value: { on: true } }).eq("key", key);
  await site.from("app_settings").update({ value: { on: true } }).eq("key", key); // no change, no row
  const rows = await rowsFor(key);
  expect(rows.map((r) => [r.action, r.before, r.after])).toEqual([
    ["setting.changed", null, { value: { on: false } }],
    ["setting.changed", { value: { on: false } }, { value: { on: true } }],
  ]);
  await service.from("app_settings").delete().eq("key", key);
});

it("deleting your own account logs the id only, and a forged actor header is ignored", async () => {
  const u = await makeUser("job_seeker");
  // A normal user can't pretend to be someone else: the header only counts for the service role.
  const forged = createClient(URL, process.env.SUPABASE_ANON_KEY!, {
    ...wsOpts,
    global: { headers: { Authorization: `Bearer ${(await u.client.auth.getSession()).data.session!.access_token}`, "x-audit-actor": adminId } },
  });
  const { error } = await forged.rpc("delete_own_account");
  expect(error).toBeNull();
  const rows = await rowsFor(u.id);
  expect(rows.map((r) => [r.action, r.actor_id, r.before])).toEqual([["account.deleted", u.id, { role: "job_seeker" }]]);
});

it("code events go through log_audit_event, which app users can't call", async () => {
  const seeker = await makeUser("job_seeker");
  const { error } = await site.rpc("log_audit_event", { p_action: "cv.opened", p_target_type: "candidate", p_target_id: seeker.id });
  expect(error).toBeNull();
  const rows = await rowsFor(seeker.id, "cv.opened");
  expect(rows.map((r) => [r.actor_id, r.actor_role])).toEqual([[adminId, "admin:operations"]]);

  const { error: denied } = await seeker.client.rpc("log_audit_event", { p_action: "cv.opened", p_target_type: "candidate", p_target_id: seeker.id });
  expect(denied).not.toBeNull();
});

it("nobody can read, change or delete the log from the app, and the service role can't rewrite it", async () => {
  const u = await makeUser("job_seeker");
  await site.from("profiles").update({ status: "suspended" }).eq("id", u.id);
  const [row] = await rowsFor(u.id);

  const { data: seen } = await u.client.from("audit_log").select("id");
  expect(seen ?? []).toEqual([]);

  const upd = await service.from("audit_log").update({ action: "nothing.happened" }).eq("id", row.id);
  expect(upd.error).not.toBeNull();
  const del = await service.from("audit_log").delete().eq("id", row.id);
  expect(del.error).not.toBeNull();
  expect((await rowsFor(u.id)).map((r) => r.action)).toEqual(["user.suspended"]);
});
