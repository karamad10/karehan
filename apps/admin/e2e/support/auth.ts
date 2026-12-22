import { expect, type Page } from "./test";
import { freshTotp } from "./totp";

export const adminEmail = process.env.ADMIN_E2E_EMAIL;
export const adminPassword = process.env.ADMIN_E2E_PASSWORD;
/** Base32 secret of the E2E admin's authenticator (seeded locally; see supabase/seed.sql). */
export const adminTotpSecret = process.env.ADMIN_E2E_TOTP_SECRET;

/** After the password, the admin site asks for the 6-digit code (B2). */
export async function passTwoFactor(page: Page, secret = adminTotpSecret) {
  if (!secret) throw new Error("Set ADMIN_E2E_TOTP_SECRET (the E2E admin's authenticator secret).");
  await expect(page).toHaveURL(/\/login\/verify/, { timeout: 15_000 });
  await page.getByPlaceholder("123456").fill(await freshTotp(secret));
  await page.getByRole("button", { name: "Continue" }).click();
}

/** Signs in through the real login form and waits for the admin Home page. */
export async function loginAsAdmin(page: Page) {
  if (!adminEmail || !adminPassword) throw new Error("Set ADMIN_E2E_EMAIL and ADMIN_E2E_PASSWORD.");
  await signIn(page, adminEmail, adminPassword);
  await passTwoFactor(page);
  await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeVisible({ timeout: 15_000 });
}

export async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}
