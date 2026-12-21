import type { SupabaseClient } from "@supabase/supabase-js";
import { expect, test } from "./support/test";
import { loginAsAdmin } from "./support/auth";
import { adminE2EEnv, createAuthUser, deleteAuthUser, supabaseAdminForE2E } from "./support/supabase";

/**
 * The jobs an admin does every day, against seeded local data:
 * handle a report (hide the post, or dismiss), hide a job straight from Home,
 * and change an app setting. Everything changed here is put back afterwards.
 */
const env = adminE2EEnv();
const runId = `pw-mod-${Date.now()}`;
const ids: Record<string, string> = {};
let db: SupabaseClient;
let savedSettings: { key: string; value: unknown }[] = [];

test.describe.configure({ mode: "serial" });
test.skip(!env.canMutate || !process.env.ADMIN_E2E_EMAIL, "Needs the local database and an admin login.");

test.beforeAll(async () => {
  db = supabaseAdminForE2E();
  ids.author = (await createAuthUser(db, { email: `${runId}-author@talentsouq.test`, password: `Pw-${runId}!9a`, role: "job_seeker", fullName: `PW ${runId} Author` })).id;
  ids.reporter = (await createAuthUser(db, { email: `${runId}-reporter@talentsouq.test`, password: `Pw-${runId}!9a`, role: "job_seeker", fullName: `PW ${runId} Reporter` })).id;
  ids.employer = (await createAuthUser(db, { email: `${runId}-emp@talentsouq.test`, password: `Pw-${runId}!9a`, role: "employer", fullName: `PW ${runId} Employer` })).id;

  for (const tag of ["hide", "dismiss"]) {
    const { data: post, error } = await db.from("posts").insert({ author_id: ids.author, body: `PW ${runId} post to ${tag}` }).select("id").single();
    if (error) throw error;
    ids[`post_${tag}`] = post.id;
    const { error: reportError } = await db.from("content_reports").insert({
      reporter_id: ids.reporter, target_type: "post", target_id: post.id, target_user_id: ids.author, reason: "spam", status: "open",
    });
    if (reportError) throw reportError;
  }

  const { data: settings } = await db.from("app_settings").select("key, value").in("key", ["gender_preference_enabled", "match_weights"]);
  savedSettings = settings ?? [];
});

test.afterAll(async () => {
  for (const s of savedSettings) await db.from("app_settings").update({ value: s.value }).eq("key", s.key);
  for (const id of [ids.author, ids.reporter, ids.employer]) await deleteAuthUser(db, id);
});

test.beforeEach(async ({ page }) => {
  await loginAsAdmin(page);
});

test("hiding a reported post hides it in the app and files the report under Acted on", async ({ page }) => {
  await page.goto("/reports");
  const card = page.locator("article").filter({ hasText: `PW ${runId} post to hide` });
  await card.getByRole("button", { name: "Hide post" }).click();
  await expect(page.locator("article").filter({ hasText: `PW ${runId} post to hide` })).toHaveCount(0, { timeout: 15_000 });

  const { data: post } = await db.from("posts").select("hidden_by_admin").eq("id", ids.post_hide).single();
  expect(post?.hidden_by_admin).toBe(true);
  await page.goto("/reports?status=actioned");
  await expect(page.locator("article").filter({ hasText: `PW ${runId} post to hide` })).toBeVisible();
});

test("dismissing a report leaves the post alone and files it under Dismissed", async ({ page }) => {
  await page.goto("/reports");
  await page.locator("article").filter({ hasText: `PW ${runId} post to dismiss` }).getByRole("button", { name: /fine, dismiss/ }).click();
  await expect(page.locator("article").filter({ hasText: `PW ${runId} post to dismiss` })).toHaveCount(0, { timeout: 15_000 });

  const { data: post } = await db.from("posts").select("hidden_by_admin").eq("id", ids.post_dismiss).single();
  expect(post?.hidden_by_admin).toBe(false);
  await page.goto("/reports?status=dismissed");
  await expect(page.locator("article").filter({ hasText: `PW ${runId} post to dismiss` })).toBeVisible();
});

test("a job can be hidden straight from Home", async ({ page }) => {
  const title = `PW ${runId} newest job`;
  const { data: job, error } = await db.from("jobs").insert({
    employer_id: ids.employer, title, employment_type: "full_time", location_mode: "remote", description: "PW fixture",
    status: "active", application_deadline: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10), is_test_data: true, test_data_label: runId,
  }).select("id").single();
  if (error) throw error;

  await page.reload();
  const row = page.locator("li").filter({ hasText: title });
  await row.getByRole("button", { name: "Hide" }).click();
  await expect.poll(async () => (await db.from("jobs").select("hidden_by_admin").eq("id", job.id).single()).data?.hidden_by_admin, { timeout: 15_000 }).toBe(true);
});

test("a feature switch saves and reaches app_settings", async ({ page }) => {
  await page.goto("/settings");
  const group = page.getByRole("radiogroup", { name: "Gender preference on jobs" });
  const form = group.locator("xpath=ancestor::form[1]");
  const before = (await db.from("app_settings").select("value").eq("key", "gender_preference_enabled").maybeSingle()).data?.value;
  const target = before === true || before === "true" ? "Hidden" : "Shown";

  await group.getByText(target, { exact: true }).click();
  await form.getByRole("button", { name: "Save" }).click();
  await expect
    .poll(async () => JSON.stringify((await db.from("app_settings").select("value").eq("key", "gender_preference_enabled").maybeSingle()).data?.value), { timeout: 15_000 })
    .toBe(target === "Shown" ? "true" : "false");
});

test("match weights save", async ({ page }) => {
  await page.goto("/settings");
  await page.getByLabel("Activity").fill("11");
  await page.getByRole("button", { name: "Save weights" }).click();
  await expect
    .poll(async () => ((await db.from("app_settings").select("value").eq("key", "match_weights").maybeSingle()).data?.value as { activity?: number } | null)?.activity, { timeout: 15_000 })
    .toBe(11);
});
