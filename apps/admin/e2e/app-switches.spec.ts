import { expect, test, type Page } from "./support/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminE2EEnv, supabaseAdminForE2E } from "./support/supabase";
import { passTwoFactor } from "./support/auth";

/**
 * AD-switches: the admin turns maintenance mode on/off and changes the minimum and latest app versions.
 * Proves the full loop: admin form → app_settings → get_app_status() (what the mobile app reads) → audit trail.
 */

const email = process.env.ADMIN_E2E_EMAIL;
const password = process.env.ADMIN_E2E_PASSWORD;
const canRun = Boolean(email && password && adminE2EEnv().canMutate);

async function login(page: Page) {
  await page.goto("/login");
  await page.getByPlaceholder("Email").fill(email!);
  await page.getByPlaceholder("Password").fill(password!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await passTwoFactor(page);
  await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeVisible({ timeout: 15_000 }); // Home runs heavy aggregates
}

type Status = { maintenance: { enabled: boolean; message_en?: string; message_ar?: string }; versions: Record<string, string> };

async function appStatus(db: SupabaseClient): Promise<Status> {
  const { data, error } = await db.rpc("get_app_status");
  if (error) throw error;
  return data as Status;
}

test.describe("admin app switches", () => {
  test.skip(!canRun, "Set ADMIN_E2E_EMAIL, ADMIN_E2E_PASSWORD, ADMIN_E2E_SUPABASE_URL, ADMIN_E2E_SUPABASE_SERVICE_ROLE_KEY and ADMIN_E2E_ALLOW_MUTATIONS=1.");
  test.describe.configure({ mode: "serial" });

  let db: SupabaseClient;
  let original: { key: string; value: unknown }[] = [];

  test.beforeAll(async () => {
    db = supabaseAdminForE2E();
    const { data, error } = await db.from("app_settings").select("key, value").in("key", ["maintenance", "app_versions"]);
    if (error) throw error;
    original = data ?? [];
  });

  test.afterAll(async () => {
    // Put both switches back exactly as they were, whatever happened in the tests.
    for (const row of original) await db.from("app_settings").upsert({ key: row.key, value: row.value });
  });

  test("maintenance needs confirmation, reaches the app, shows a banner, and is audited", async ({ page }) => {
    const message = `Back soon ${Date.now()}`;
    await login(page);
    await page.goto("/health");
    const panel = page.locator("#app-switches");
    await expect(panel.getByRole("heading", { name: "Maintenance mode" })).toBeVisible();

    // Without the confirmation tick nothing changes.
    await panel.getByLabel("Message (English)").fill(message);
    await panel.getByRole("button", { name: "Turn maintenance on" }).click();
    await expect(panel.getByRole("status")).toContainText("tick the confirmation box", { timeout: 15_000 });
    expect((await appStatus(db)).maintenance.enabled).toBe(false);

    // With it, maintenance goes on and the RPC the mobile app polls says so, with the message.
    await panel.getByLabel("Message (English)").fill(message);
    await panel.getByLabel("I understand this locks all users out of the app").check();
    await panel.getByRole("button", { name: "Turn maintenance on" }).click();
    await expect(panel.getByRole("status")).toContainText("Maintenance is ON", { timeout: 15_000 });
    await expect(page.getByTestId("maintenance-banner")).toContainText("Maintenance mode is ON");
    const on = await appStatus(db);
    expect(on.maintenance).toMatchObject({ enabled: true, message_en: message });

    // The banner follows the admin to other pages.
    await page.goto("/users");
    await expect(page.getByTestId("maintenance-banner")).toContainText("Maintenance mode is ON");

    // Turning it off needs no tick, and is recorded with the admin's email.
    await page.goto("/health");
    await page.locator("#app-switches").getByRole("button", { name: "Turn maintenance off" }).click();
    await expect(panel.getByRole("status")).toContainText("Maintenance is off", { timeout: 15_000 });
    await expect(page.getByTestId("maintenance-banner")).toHaveCount(0);
    expect((await appStatus(db)).maintenance.enabled).toBe(false);

    const history = page.locator("#app-switches tr");
    await expect(history.filter({ hasText: "Maintenance turned ON" }).first()).toContainText(email!);
    await expect(history.filter({ hasText: "Maintenance off" }).first()).toContainText(email!);
  });

  test("versions are validated, need confirmation, and reach the app", async ({ page }) => {
    await login(page);
    await page.goto("/health");
    const panel = page.locator("#app-switches");

    // Minimum above latest is refused.
    await panel.getByLabel("iOS minimum").fill("2.0.0");
    await panel.getByLabel("iOS latest").fill("1.5.0");
    await panel.getByLabel("The new build is live in the stores").check();
    await panel.getByRole("button", { name: "Save versions" }).click();
    await expect(panel.getByRole("status")).toContainText("minimum version can't be higher", { timeout: 15_000 });

    // A valid change without the tick is refused too.
    await panel.getByLabel("iOS minimum").fill("1.1.0");
    await panel.getByLabel("iOS latest").fill("1.2.0");
    await panel.getByRole("button", { name: "Save versions" }).click();
    await expect(panel.getByRole("status")).toContainText("tick the confirmation box", { timeout: 15_000 });
    expect((await appStatus(db)).versions.min_ios).not.toBe("1.1.0");

    // With the tick it saves, and the app sees it.
    await panel.getByLabel("iOS minimum").fill("1.1.0");
    await panel.getByLabel("iOS latest").fill("1.2.0");
    await panel.getByLabel("The new build is live in the stores").check();
    await panel.getByRole("button", { name: "Save versions" }).click();
    await expect(panel.getByRole("status")).toContainText("App versions saved", { timeout: 15_000 });
    expect((await appStatus(db)).versions).toMatchObject({ min_ios: "1.1.0", latest_ios: "1.2.0" });
    await expect(panel.getByLabel("iOS minimum")).toHaveValue("1.1.0");
    await expect(page.locator("#app-switches tr").filter({ hasText: "iOS min 1.1.0 / latest 1.2.0" }).first()).toContainText(email!);
  });
});
