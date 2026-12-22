import { expect, test } from "./support/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminE2EEnv, createAuthUser, deleteAuthUser, supabaseAdminForE2E } from "./support/supabase";
import { passTwoFactor } from "./support/auth";

/**
 * The launch clean-up page: mark by email, keep one, refuse without the
 * confirmation word, then delete. Deletes EVERY marked account in the target
 * database, so it only runs with the seeded-mutation opt-in, and it sets any
 * pre-existing marked accounts/jobs (local seed data) aside for the run.
 */
const email = process.env.ADMIN_E2E_EMAIL;
const password = process.env.ADMIN_E2E_PASSWORD;
const canRun = Boolean(email && password && adminE2EEnv().canMutate);

test.describe("admin test-data clean-up", () => {
  test.skip(!canRun, "Set ADMIN_E2E_EMAIL, ADMIN_E2E_PASSWORD, ADMIN_E2E_SUPABASE_URL, ADMIN_E2E_SUPABASE_SERVICE_ROLE_KEY and ADMIN_E2E_ALLOW_MUTATIONS=1.");
  test.describe.configure({ mode: "serial" });

  let db: SupabaseClient;
  let setAsideProfiles: string[] = [];
  let setAsideJobs: string[] = [];
  const stamp = Date.now();
  const doomedEmail = `purge-doomed-${stamp}@example.com`;
  const keptEmail = `purge-kept-${stamp}@example.com`;
  let keptId: string | undefined;
  let doomedId: string | undefined;

  async function flag(table: "profiles" | "jobs", ids: string[], value: boolean) {
    for (let i = 0; i < ids.length; i += 200) await db.from(table).update({ is_test_data: value }).in("id", ids.slice(i, i + 200));
  }

  test.beforeAll(async () => {
    db = supabaseAdminForE2E();
    setAsideProfiles = ((await db.from("profiles").select("id").eq("is_test_data", true)).data ?? []).map((r) => r.id);
    setAsideJobs = ((await db.from("jobs").select("id").eq("is_test_data", true)).data ?? []).map((r) => r.id);
    await flag("profiles", setAsideProfiles, false);
    await flag("jobs", setAsideJobs, false);
    doomedId = (await createAuthUser(db, { email: doomedEmail, password: "Sup3rSecret!", role: "employer", fullName: "Purge Doomed" })).id;
    keptId = (await createAuthUser(db, { email: keptEmail, password: "Sup3rSecret!", role: "job_seeker", fullName: "Purge Kept" })).id;
  });

  test.afterAll(async () => {
    await deleteAuthUser(db, keptId);
    await deleteAuthUser(db, doomedId);
    await flag("profiles", setAsideProfiles, true);
    await flag("jobs", setAsideJobs, true);
  });

  test("marks by email, keeps one, confirms, and deletes the rest", async ({ page }) => {
    await page.goto("/login");
    await page.getByPlaceholder("Email").fill(email!);
    await page.getByPlaceholder("Password").fill(password!);
    await page.getByRole("button", { name: "Sign in" }).click();
    await passTwoFactor(page);
    await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeVisible({ timeout: 15_000 }); // Home runs heavy aggregates

    await page.goto("/test-data");
    await page.locator('textarea[name="emails"]').fill(`${doomedEmail}\n${keptEmail}, nobody-${stamp}@example.com`);
    await page.getByRole("button", { name: "Mark as test" }).click();
    await expect(page.getByText("Marked 2 of 3 emails")).toBeVisible({ timeout: 15_000 });
    await expect(page.locator("tr").filter({ hasText: doomedEmail })).toBeVisible();

    await page.locator("tr").filter({ hasText: keptEmail }).getByRole("button", { name: "Keep (unmark)" }).click();
    await expect(page.locator("tr").filter({ hasText: keptEmail })).toHaveCount(0);

    await page.getByRole("button", { name: "Delete all test data" }).click();
    await expect(page.getByText("Nothing was deleted: type DELETE")).toBeVisible({ timeout: 15_000 });
    expect((await db.from("profiles").select("id").eq("id", doomedId!)).data).toHaveLength(1);

    await page.locator("#confirm").fill("DELETE");
    await page.getByRole("button", { name: "Delete all test data" }).click();
    await expect(page.getByText(/Deleted 1 account/)).toBeVisible({ timeout: 15_000 });

    expect((await db.from("profiles").select("id").eq("id", doomedId!)).data).toEqual([]);
    expect((await db.from("profiles").select("id").eq("id", keptId!)).data).toHaveLength(1);
  });

  test("the Users page marks and unmarks, and never offers it for admins", async ({ page }) => {
    await page.goto("/login");
    await page.getByPlaceholder("Email").fill(email!);
    await page.getByPlaceholder("Password").fill(password!);
    await page.getByRole("button", { name: "Sign in" }).click();
    await passTwoFactor(page);
    await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeVisible({ timeout: 15_000 }); // Home runs heavy aggregates

    await page.goto(`/users?q=${encodeURIComponent(keptEmail)}`);
    const row = page.locator("tr").filter({ hasText: keptEmail });
    await row.getByRole("button", { name: "Mark as test" }).click();
    await expect(row.getByRole("button", { name: "Unmark test" })).toBeVisible();
    expect((await db.from("profiles").select("is_test_data").eq("id", keptId!).single()).data?.is_test_data).toBe(true);
    await row.getByRole("button", { name: "Unmark test" }).click();
    await expect(row.getByRole("button", { name: "Mark as test" })).toBeVisible();

    await page.goto(`/users?q=${encodeURIComponent(email!)}`);
    await expect(page.locator("tr").filter({ hasText: email! }).getByRole("button", { name: "Mark as test" })).toHaveCount(0);
  });
});
