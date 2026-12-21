import { createClient } from "@supabase/supabase-js";
import { URL, ANON, SERVICE, wsOpts, makeUser } from "./helpers";

// Maintenance mode and forced update (20261221120000_app_status_switches.sql).

const service = () => createClient(URL, SERVICE, wsOpts);
const anon = () => createClient(URL, ANON, wsOpts);

async function setSetting(key: string, value: unknown, updatedBy: string | null = null) {
  const { error } = await service()
    .from("app_settings")
    .upsert({ key, value, updated_by: updatedBy, updated_at: new Date().toISOString() });
  if (error) throw error;
}

const OFF = { enabled: false, message_en: "", message_ar: "" };

afterAll(async () => {
  await setSetting("maintenance", OFF);
});

it("anyone, even signed out, can read the app status; it starts switched off", async () => {
  await setSetting("maintenance", OFF);
  const { data, error } = await anon().rpc("get_app_status");
  expect(error).toBeNull();
  expect(data.maintenance.enabled).toBe(false);
  expect(data.versions).toEqual(expect.objectContaining({ min_ios: expect.any(String), min_android: expect.any(String) }));
  expect(data.is_admin).toBe(false);
});

it("the status carries the maintenance message in both languages when switched on", async () => {
  await setSetting("maintenance", { enabled: true, message_en: "Back at 10:00", message_ar: "نعود الساعة 10:00" });
  const { data } = await anon().rpc("get_app_status");
  expect(data.maintenance).toEqual({ enabled: true, message_en: "Back at 10:00", message_ar: "نعود الساعة 10:00" });
  await setSetting("maintenance", OFF);
});

it("is_admin is true only for a platform admin", async () => {
  const seeker = await makeUser("job_seeker");
  expect((await seeker.client.rpc("get_app_status")).data.is_admin).toBe(false);

  const admin = await makeUser("job_seeker");
  await service().from("profiles").update({ role: "admin" }).eq("id", admin.id);
  expect((await admin.client.rpc("get_app_status")).data.is_admin).toBe(true);
});

it("the status exposes nothing else from app_settings", async () => {
  const { data } = await anon().rpc("get_app_status");
  expect(Object.keys(data).sort()).toEqual(["is_admin", "maintenance", "versions"]);
});

it("signed-in users and anonymous callers cannot switch maintenance on", async () => {
  const seeker = await makeUser("job_seeker");
  for (const client of [anon(), seeker.client]) {
    await client.from("app_settings").update({ value: { enabled: true } }).eq("key", "maintenance");
    await client.from("app_settings").upsert({ key: "maintenance", value: { enabled: true } });
  }
  const { data } = await anon().rpc("get_app_status");
  expect(data.maintenance.enabled).toBe(false);
});

it("every change is audited with who made it; unchanged saves are not", async () => {
  const admin = await makeUser("job_seeker");
  await service().from("profiles").update({ role: "admin" }).eq("id", admin.id);
  const before = new Date().toISOString();

  await setSetting("maintenance", { enabled: true, message_en: "audit", message_ar: "" }, admin.id);
  await setSetting("maintenance", { enabled: true, message_en: "audit", message_ar: "" }, admin.id); // same value
  await setSetting("maintenance", OFF, admin.id);

  const { data: rows } = await service()
    .from("app_settings_audit")
    .select("key, old_value, new_value, changed_by")
    .eq("key", "maintenance")
    .eq("changed_by", admin.id)
    .gte("changed_at", before)
    .order("id");
  expect(rows).toHaveLength(2);
  expect(rows![0]!.new_value.enabled).toBe(true);
  expect(rows![1]!.old_value.enabled).toBe(true);
  expect(rows![1]!.new_value.enabled).toBe(false);
});

it("signed-in users cannot read the audit trail", async () => {
  const seeker = await makeUser("job_seeker");
  const { data } = await seeker.client.from("app_settings_audit").select("id").limit(1);
  expect(data ?? []).toEqual([]);
});
