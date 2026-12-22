import { createClient } from "@supabase/supabase-js";
import { URL, ANON, SERVICE, wsOpts, makeUser, baseJob } from "./helpers";

it("admin-hidden job is excluded from the public feed but visible to its owner", async () => {
  const e = await makeUser("employer");
  const seeker = await makeUser("job_seeker");
  const { data: job } = await e.client.from("jobs").insert(baseJob(e.id)).select("id").single();
  const service = createClient(URL, SERVICE, wsOpts);
  await service.from("jobs").update({ hidden_by_admin: true, moderation_reason: "spam" }).eq("id", job!.id);
  const { data: feed } = await seeker.client.from("jobs").select("id").eq("id", job!.id);
  expect(feed ?? []).toEqual([]);
  const { data: owned } = await e.client.from("jobs").select("id, hidden_by_admin").eq("id", job!.id);
  expect(owned?.[0]?.hidden_by_admin).toBe(true);
});

it("a normal client cannot change another user's status (privileged guard)", async () => {
  const e = await makeUser("employer");
  const other = await makeUser("job_seeker");
  await e.client.from("profiles").update({ status: "suspended" }).eq("id", other.id);
  const service = createClient(URL, SERVICE, wsOpts);
  const { data: row } = await service.from("profiles").select("status").eq("id", other.id).single();
  expect(row!.status).toBe("active");
});

it("an employer cannot clear hidden_by_admin on their own job", async () => {
  const e = await makeUser("employer");
  const { data: job } = await e.client.from("jobs").insert(baseJob(e.id)).select("id").single();
  const service = createClient(URL, SERVICE, wsOpts);
  await service.from("jobs").update({ hidden_by_admin: true }).eq("id", job!.id);
  // employer tries to un-hide their own job
  await e.client.from("jobs").update({ hidden_by_admin: false }).eq("id", job!.id);
  const { data: after } = await service.from("jobs").select("hidden_by_admin").eq("id", job!.id).single();
  expect(after!.hidden_by_admin).toBe(true); // guard reverted the employer's change
});

it("service role can suspend a user; broadcast notifications stay owner-only", async () => {
  const service = createClient(URL, SERVICE, wsOpts);
  const a = await makeUser("job_seeker");
  const b = await makeUser("employer");
  await service.from("profiles").update({ status: "suspended" }).eq("id", a.id);
  const { data: arow } = await service.from("profiles").select("status").eq("id", a.id).single();
  expect(arow!.status).toBe("suspended");
  // Suspended accounts can't read anything (B10); this part is about who sees a broadcast.
  await service.from("profiles").update({ status: "active" }).eq("id", a.id);
  await service.from("notifications").insert([{ user_id: a.id, type: "broadcast", title: "Hi", body: "seekers only", data: {} }]);
  const { data: aSees } = await a.client.from("notifications").select("type").eq("user_id", a.id);
  expect(aSees!.some((n: any) => n.type === "broadcast")).toBe(true);
  const { data: bLeak } = await b.client.from("notifications").select("id").eq("user_id", a.id);
  expect(bLeak ?? []).toEqual([]);
});

it("nobody can give themselves an admin role (B2)", async () => {
  const u = await makeUser("job_seeker");
  await u.client.from("profiles").update({ admin_role: "owner" }).eq("id", u.id);
  const service = createClient(URL, SERVICE, wsOpts);
  const { data: row } = await service.from("profiles").select("role, admin_role").eq("id", u.id).single();
  expect(row).toEqual({ role: "job_seeker", admin_role: null });
  // The service role (admin server) can set it.
  await service.from("profiles").update({ admin_role: "viewer" }).eq("id", u.id);
  const { data: after } = await service.from("profiles").select("admin_role").eq("id", u.id).single();
  expect(after!.admin_role).toBe("viewer");
});
