import { safeNext } from "../lib/safeNext";
import { expect, test } from "./support/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminE2EEnv, supabaseAdminForE2E } from "./support/supabase";
import { adminEmail, adminPassword, adminTotpSecret, passTwoFactor, signIn } from "./support/auth";
import { freshTotp } from "./support/totp";

/**
 * B2 · Admin security.
 * - A password alone never opens the admin site: a 6-digit code is required.
 * - An admin without an authenticator app is made to set one up.
 * - Roles: operations and viewer admins can't open owner-only pages.
 */

const SECOND_ADMIN = "test-admin-02@talentsouq.test";
const SEEDED_PASSWORD = "TestData!2026";

test.describe("two-factor login", () => {
  test.skip(!adminEmail || !adminPassword || !adminTotpSecret, "Set ADMIN_E2E_EMAIL, ADMIN_E2E_PASSWORD and ADMIN_E2E_TOTP_SECRET.");

  test("the password alone opens nothing; a wrong code is refused; the right code signs in", async ({ page }) => {
    await signIn(page, adminEmail!, adminPassword!);
    await expect(page).toHaveURL(/\/login\/verify/);
    await expect(page.getByRole("heading", { name: "Enter your code" })).toBeVisible();

    // Straight to an admin page with only the password: sent back to the code screen.
    await page.goto("/users");
    await expect(page).toHaveURL(/\/login\/verify/);

    await page.getByPlaceholder("123456").fill("000000");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL(/error=code/);
    await expect(page.getByText("That code didn't match.")).toBeVisible();

    await passTwoFactor(page);
    await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeVisible({ timeout: 15_000 });
    await page.goto("/users");
    await expect(page).toHaveURL(/\/users/);
  });
});

test("a sign-in link can only lead to a page of this site", () => {
  const at = "https://admin.example.com/auth/callback";
  for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "/.//evil.com", "/a/..//evil.com", "javascript:alert(1)", "", null]) {
    expect(safeNext(bad, at).href, String(bad)).toBe("https://admin.example.com/set-password");
  }
  expect(safeNext("/employer?tab=jobs", at).href).toBe("https://admin.example.com/employer?tab=jobs");
});

test.describe("setup and roles", () => {
  test.skip(!adminE2EEnv().canMutate, "Set ADMIN_E2E_SUPABASE_URL, ADMIN_E2E_SUPABASE_SERVICE_ROLE_KEY and ADMIN_E2E_ALLOW_MUTATIONS=1.");
  test.describe.configure({ mode: "serial" });

  let db: SupabaseClient;
  let secondId: string;

  async function removeFactors() {
    const { data } = await db.auth.admin.mfa.listFactors({ userId: secondId });
    for (const f of data?.factors ?? []) await db.auth.admin.mfa.deleteFactor({ userId: secondId, id: f.id });
  }

  test.beforeAll(async () => {
    db = supabaseAdminForE2E();
    const { data, error } = await db.from("profiles").select("id").eq("email", SECOND_ADMIN).single();
    if (error) throw error;
    secondId = data.id;
    await removeFactors();
  });

  test.afterAll(async () => {
    await db.from("profiles").update({ admin_role: "owner" }).eq("id", secondId);
    await removeFactors();
  });

  test("an admin without an authenticator sets one up, then a viewer can't open owner pages", async ({ page }) => {
    await signIn(page, SECOND_ADMIN, SEEDED_PASSWORD);
    await expect(page).toHaveURL(/\/login\/setup-2fa/, { timeout: 15_000 });
    await page.goto("/settings");
    await expect(page).toHaveURL(/\/login\/setup-2fa/);

    await page.getByRole("button", { name: "Show my QR code" }).click();
    await expect(page.getByAltText("QR code for your authenticator app")).toBeVisible();
    const secret = (await page.getByTestId("totp-secret").textContent())!.trim();
    expect(secret).toMatch(/^[A-Z2-7]{16,}$/);

    await page.getByPlaceholder("123456").fill("000000");
    await page.getByRole("button", { name: "Finish setup" }).click();
    await expect(page.getByText("That code didn't match.")).toBeVisible();

    await page.getByPlaceholder("123456").fill(await freshTotp(secret));
    await page.getByRole("button", { name: "Finish setup" }).click();
    await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeVisible({ timeout: 15_000 });

    // Owner: sees the owner-only menu items.
    const menu = page.getByRole("navigation", { name: "Admin sections" }).first();
    await expect(menu.getByRole("link", { name: /App settings/ })).toBeVisible();

    // Viewer: owner pages are refused and hidden; moderation pages still open (read-only).
    await db.from("profiles").update({ admin_role: "viewer" }).eq("id", secondId);
    await page.goto("/settings");
    await expect(page).toHaveURL(/\/\?error=role/);
    await expect(page.getByTestId("role-notice")).toContainText("viewer");
    await expect(menu.getByRole("link", { name: /App settings/ })).toHaveCount(0);
    await expect(menu.getByRole("link", { name: /Reports/ })).toBeVisible();
    await page.goto("/test-data");
    await expect(page).toHaveURL(/\/\?error=role/);

    // Operations: moderation pages open, owner pages still refused.
    await db.from("profiles").update({ admin_role: "operations" }).eq("id", secondId);
    await page.goto("/jobs");
    await expect(page).toHaveURL(/\/jobs/);
    await page.goto("/health");
    await expect(page).toHaveURL(/\/\?error=role/);

    // An admin account nobody gave a role to gets nothing, not even read access.
    await db.from("profiles").update({ admin_role: null }).eq("id", secondId);
    await page.goto("/jobs");
    await expect(page).toHaveURL(/\/login/);
  });
});
