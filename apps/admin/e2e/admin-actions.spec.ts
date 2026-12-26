import { expect, test, type Page, type TestInfo } from "./support/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import path from "node:path";
import { adminE2EEnv, createAuthUser, deleteAuthUser, normalized, supabaseAdminForE2E } from "./support/supabase";
import { passTwoFactor } from "./support/auth";

const email = process.env.ADMIN_E2E_EMAIL;
const password = process.env.ADMIN_E2E_PASSWORD;
const seededEnv = adminE2EEnv();
const canRunSeededTests = Boolean(email && password && seededEnv.canMutate);
const canRunBroadcastTest = process.env.ADMIN_E2E_ALLOW_BROADCASTS === "1";
const broadcastTest = canRunBroadcastTest ? test : test.skip;

function screenshotPath(testInfo: TestInfo, name: string) {
  const safeName = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  return path.resolve("e2e", "screenshots", testInfo.project.name, `${safeName}.png`);
}

async function capture(page: Page, testInfo: TestInfo, name: string) {
  await page.screenshot({ path: screenshotPath(testInfo, name), fullPage: true, caret: "initial" });
}

async function login(page: Page) {
  if (!email || !password) throw new Error("Set ADMIN_E2E_EMAIL and ADMIN_E2E_PASSWORD.");
  await page.goto("/login");
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await passTwoFactor(page);
  await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeVisible({ timeout: 15_000 }); // Home runs heavy aggregates
}

async function rowByText(page: Page, text: string) {
  const row = page.locator("tr").filter({ hasText: text }).first();
  await expect(row).toBeVisible();
  return row;
}

async function listItemByText(page: Page, text: string) {
  const item = page.locator("li").filter({ hasText: text }).first();
  await expect(item).toBeVisible();
  return item;
}

async function categoryInputByValue(page: Page, value: string) {
  const escapedValue = value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  const input = page.locator(`input[name="name"][value="${escapedValue}"]`).first();
  await expect(input).toBeVisible();
  return input;
}

test.describe("admin seeded action flows", () => {
  test.skip(!canRunSeededTests, "Set ADMIN_E2E_EMAIL, ADMIN_E2E_PASSWORD, ADMIN_E2E_SUPABASE_URL, ADMIN_E2E_SUPABASE_SERVICE_ROLE_KEY, and ADMIN_E2E_ALLOW_MUTATIONS=1 to run seeded action flows.");
  test.describe.configure({ mode: "serial" });

  const runId = `pw-${Date.now()}`;
  const testPassword = `Test-${runId}-A1!`;
  let db: SupabaseClient | null = null;
  const seeded = {
    employerId: "",
    seekerId: "",
    jobId: "",
    categoryId: "",
    promotedSkillId: "",
    deletedSkillId: "",
    broadcastTitle: `PW Broadcast ${runId}`,
    categoryName: `PW Category ${runId}`,
    renamedCategoryName: `PW Category Renamed ${runId}`,
    jobTitle: `PW QA Job ${runId}`,
    seekerName: `Seeker ${runId}`,
    employerName: `Employer ${runId}`,
    seekerEmail: `seeker-${runId}@example.com`,
    employerEmail: `employer-${runId}@example.com`,
    testerEmail: `tester-${runId}@example.com`,
    promotedSkill: `PW Skill Promote ${runId}`,
    deletedSkill: `PW Skill Delete ${runId}`,
  };

  function e2eDb() {
    if (!db) throw new Error("Seeded E2E database client is not initialized.");
    return db;
  }

  test.beforeAll(async () => {
    db = supabaseAdminForE2E();
    const [employer, seeker] = await Promise.all([
      createAuthUser(e2eDb(), { email: seeded.employerEmail, password: testPassword, role: "employer", fullName: seeded.employerName }),
      createAuthUser(e2eDb(), { email: seeded.seekerEmail, password: testPassword, role: "job_seeker", fullName: seeded.seekerName }),
    ]);
    seeded.employerId = employer.id;
    seeded.seekerId = seeker.id;

    const { data: job, error: jobError } = await e2eDb().from("jobs").insert({
      employer_id: seeded.employerId,
      title: seeded.jobTitle,
      category: "Engineering",
      employment_type: "full_time",
      location_mode: "remote",
      location_text: "Riyadh",
      description: "Temporary Playwright seeded job.",
      application_deadline: "2099-12-31",
      status: "active",
      is_featured: false,
    }).select("id").single();
    if (jobError) throw jobError;
    seeded.jobId = job.id;

    const { data: skills, error: skillError } = await e2eDb().from("skills").insert([
      { name: seeded.promotedSkill, name_normalized: normalized(seeded.promotedSkill), is_custom: true, created_by: seeded.seekerId },
      { name: seeded.deletedSkill, name_normalized: normalized(seeded.deletedSkill), is_custom: true, created_by: seeded.seekerId },
    ]).select("id, name");
    if (skillError) throw skillError;
    seeded.promotedSkillId = skills.find((s: { name: string }) => s.name === seeded.promotedSkill)?.id ?? "";
    seeded.deletedSkillId = skills.find((s: { name: string }) => s.name === seeded.deletedSkill)?.id ?? "";
  });

  test.afterAll(async () => {
    if (!db) return;
    await db.from("broadcasts").delete().ilike("title", `PW Broadcast ${runId}%`);
    await db.from("notifications").delete().ilike("title", `PW Broadcast ${runId}%`);
    await db.from("job_categories").delete().in("name_normalized", [normalized(seeded.categoryName), normalized(seeded.renamedCategoryName)]);
    await db.from("skills").delete().in("id", [seeded.promotedSkillId, seeded.deletedSkillId].filter(Boolean));
    await db.from("beta_testers").delete().eq("email", seeded.testerEmail);
    await deleteAuthUser(db, seeded.seekerId);
    await deleteAuthUser(db, seeded.employerId);
  });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("filters users and toggles a seeded user suspension", async ({ page }, testInfo) => {
    await page.getByRole("link", { name: "People", exact: true }).click();
    await page.getByPlaceholder("Search name or email").fill(seeded.seekerName);
    await page.getByRole("button", { name: "Search" }).click();
    const row = await rowByText(page, seeded.seekerEmail);
    await expect(row.getByText("Active", { exact: true })).toBeVisible();
    await capture(page, testInfo, "11-seeded-user-active");

    await row.getByRole("button", { name: "Suspend" }).click();
    const suspendedRow = await rowByText(page, seeded.seekerEmail);
    await expect(suspendedRow.getByText("Suspended", { exact: true })).toBeVisible();
    await expect(suspendedRow.getByRole("button", { name: "Reactivate" })).toBeVisible();
    await capture(page, testInfo, "12-seeded-user-suspended");

    await suspendedRow.getByRole("button", { name: "Reactivate" }).click();
    const activeRow = await rowByText(page, seeded.seekerEmail);
    await expect(activeRow.getByText("Active", { exact: true })).toBeVisible();
    await capture(page, testInfo, "13-seeded-user-reactivated");

    // B3: both steps are in the audit log, naming the admin who did them.
    const { data: admin } = await db!.from("profiles").select("id").eq("email", email!).single();
    const { data: logged } = await db!
      .from("audit_log")
      .select("action, actor_id, actor_role")
      .eq("target_id", seeded.seekerId)
      .in("action", ["user.suspended", "user.reactivated"])
      .order("id");
    expect(logged).toEqual([
      { action: "user.suspended", actor_id: admin!.id, actor_role: "admin:owner" },
      { action: "user.reactivated", actor_id: admin!.id, actor_role: "admin:owner" },
    ]);
    await page.goto(`/activity?who=${encodeURIComponent(email!)}`);
    const table = page.getByTestId("activity-table");
    await expect(table.locator("tr").filter({ hasText: seeded.seekerEmail }).filter({ hasText: "Suspended an account" })).toBeVisible();
    await expect(table.locator("tr").filter({ hasText: seeded.seekerEmail }).filter({ hasText: "Reactivated an account" })).toBeVisible();
    await capture(page, testInfo, "13b-activity-log");
    const csv = await page.request.get(`/activity/export?who=${encodeURIComponent(email!)}&action=user.suspended`);
    expect(csv.status()).toBe(200);
    expect(csv.headers()["content-type"]).toContain("text/csv");
    const text = await csv.text();
    expect(text.split("\r\n")[0]).toContain('"when_utc"');
    expect(text).toContain(seeded.seekerEmail);
    expect(text).not.toContain("Reactivated an account");
  });

  test("verifying an employer marks it vetted, and Unverify takes it back", async ({ page }) => {
    await page.getByRole("link", { name: "People", exact: true }).click();
    await page.getByPlaceholder("Search name or email").fill(seeded.employerName);
    await page.getByRole("button", { name: "Search" }).click();
    const row = await rowByText(page, seeded.employerEmail);
    await row.getByRole("button", { name: "Verify", exact: true }).click();
    await expect((await rowByText(page, seeded.employerEmail)).getByRole("button", { name: "Unverify" })).toBeVisible();
    const verified = async () =>
      (await db!.from("employer_profiles").select("license_verified").eq("profile_id", seeded.employerId).single()).data?.license_verified;
    expect(await verified()).toBe(true);

    await (await rowByText(page, seeded.employerEmail)).getByRole("button", { name: "Unverify" }).click();
    await expect((await rowByText(page, seeded.employerEmail)).getByRole("button", { name: "Verify", exact: true })).toBeVisible();
    expect(await verified()).toBe(false);
  });

  test("beta testers can be added from a pasted list and removed", async ({ page }) => {
    await page.goto("/testers");
    // Mixed case, a duplicate and a non-address: one clean row comes out.
    await page.locator('textarea[name="emails"]').fill(`${seeded.testerEmail.toUpperCase()}\n${seeded.testerEmail}, not-an-email`);
    await page.getByRole("button", { name: "Add testers" }).click();
    await expect(page).toHaveURL(/added=1/);
    const row = await rowByText(page, seeded.testerEmail);
    const { data: rows } = await db!.from("beta_testers").select("email, store").eq("email", seeded.testerEmail);
    expect(rows).toEqual([{ email: seeded.testerEmail, store: "play" }]);

    await row.getByRole("button", { name: "Remove" }).click();
    await expect(page.locator("tr").filter({ hasText: seeded.testerEmail })).toHaveCount(0);
    const { count } = await db!.from("beta_testers").select("email", { count: "exact", head: true }).eq("email", seeded.testerEmail);
    expect(count).toBe(0);
  });

  test("filters jobs and toggles hide plus close/reopen actions", async ({ page }, testInfo) => {
    await page.getByRole("link", { name: "Jobs", exact: true }).click();
    await page.getByPlaceholder("Search title").fill(seeded.jobTitle);
    await page.getByRole("button", { name: "Search" }).click();
    const row = await rowByText(page, seeded.jobTitle);
    await expect(row.getByText("Open", { exact: true })).toBeVisible();
    await capture(page, testInfo, "14-seeded-job-active");

    await row.getByRole("button", { name: "Hide" }).click();
    const hiddenRow = await rowByText(page, seeded.jobTitle);
    await expect(hiddenRow.getByText("Hidden", { exact: true })).toBeVisible();
    await expect(hiddenRow.getByRole("button", { name: "Unhide" })).toBeVisible();
    await capture(page, testInfo, "15-seeded-job-hidden");

    await hiddenRow.getByRole("button", { name: "Unhide" }).click();
    const unhiddenRow = await rowByText(page, seeded.jobTitle);
    await expect(unhiddenRow.getByRole("button", { name: "Hide" })).toBeVisible();

    await unhiddenRow.getByRole("button", { name: "Close" }).click();
    const closedRow = await rowByText(page, seeded.jobTitle);
    await expect(closedRow.getByText("Closed", { exact: true })).toBeVisible();
    await expect(closedRow.getByRole("button", { name: "Reopen" })).toBeVisible();
    await capture(page, testInfo, "16-seeded-job-closed");

    await closedRow.getByRole("button", { name: "Reopen" }).click();
    const reopenedRow = await rowByText(page, seeded.jobTitle);
    await expect(reopenedRow.getByText("Open", { exact: true })).toBeVisible();
    await capture(page, testInfo, "17-seeded-job-reopened");
  });

  test("a job that sets a gender preference waits on the review list until marked OK", async ({ page }, testInfo) => {
    const { error } = await e2eDb().from("jobs").update({ gender_preference: "male" }).eq("id", seeded.jobId);
    if (error) throw error;

    await page.goto(`/jobs?review=true&q=${encodeURIComponent(seeded.jobTitle)}`);
    const row = await rowByText(page, seeded.jobTitle);
    await expect(row.getByText("To review", { exact: true })).toBeVisible();
    await expect(row.getByText("Gender")).toBeVisible();
    await capture(page, testInfo, "17b-seeded-job-to-review");

    await row.getByRole("button", { name: "OK, reviewed" }).click();
    await expect(page.locator("tbody tr").filter({ hasText: seeded.jobTitle })).toHaveCount(0);

    const { data } = await e2eDb().from("jobs").select("criteria_reviewed_at").eq("id", seeded.jobId).single();
    expect(data?.criteria_reviewed_at).toBeTruthy();
  });

  test("creates renames and deletes a category", async ({ page }, testInfo) => {
    await page.getByRole("link", { name: /^Skills & categories/ }).click();
    await page.getByPlaceholder("New category").fill(seeded.categoryName);
    await page.getByRole("button", { name: "Add" }).click();
    let input = await categoryInputByValue(page, seeded.categoryName);
    await capture(page, testInfo, "18-category-created");

    await input.fill(seeded.renamedCategoryName);
    await input.locator("xpath=ancestor::li[1]").getByRole("button", { name: "Save" }).click();
    input = await categoryInputByValue(page, seeded.renamedCategoryName);
    await expect(input).toHaveValue(seeded.renamedCategoryName);
    await capture(page, testInfo, "19-category-renamed");

    await input.locator("xpath=ancestor::li[1]").getByRole("button", { name: "Delete" }).click();
    await expect(page.locator(`input[name="name"][value="${seeded.renamedCategoryName}"]`)).toHaveCount(0);
    await capture(page, testInfo, "20-category-deleted");
  });

  test("promotes and deletes custom skills awaiting review", async ({ page }, testInfo) => {
    await page.getByRole("link", { name: /^Skills & categories/ }).click();
    await expect(page.getByText(seeded.promotedSkill)).toBeVisible();
    await expect(page.getByText(seeded.deletedSkill)).toBeVisible();
    await capture(page, testInfo, "21-custom-skills-pending");

    const promoteRow = await listItemByText(page, seeded.promotedSkill);
    await promoteRow.getByRole("button", { name: "Keep" }).click();
    await expect(page.getByText(seeded.promotedSkill)).toHaveCount(0);
    await capture(page, testInfo, "22-custom-skill-promoted");

    const deleteRow = await listItemByText(page, seeded.deletedSkill);
    await deleteRow.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText(seeded.deletedSkill)).toHaveCount(0);
    await capture(page, testInfo, "23-custom-skill-deleted");
  });

  broadcastTest("sends a broadcast to seekers and records history", async ({ page }, testInfo) => {
    await page.getByRole("link", { name: "Announcements", exact: true }).click();
    await page.getByPlaceholder("Title").fill(seeded.broadcastTitle);
    await page.getByPlaceholder("Message").fill(`Temporary broadcast for ${runId}`);
    await page.locator('select[name="segment"]').selectOption("seekers");
    await page.getByRole("button", { name: "Send broadcast" }).click();
    const row = await rowByText(page, seeded.broadcastTitle);
    await expect(row.getByText("Job seekers")).toBeVisible();
    await capture(page, testInfo, "24-broadcast-sent");
  });
});
