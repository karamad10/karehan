import { expect, type Page } from "./test";

export const adminEmail = process.env.ADMIN_E2E_EMAIL;
export const adminPassword = process.env.ADMIN_E2E_PASSWORD;

/** Signs in through the real login form and waits for the admin Home page. */
export async function loginAsAdmin(page: Page) {
  if (!adminEmail || !adminPassword) throw new Error("Set ADMIN_E2E_EMAIL and ADMIN_E2E_PASSWORD.");
  await signIn(page, adminEmail, adminPassword);
  await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeVisible({ timeout: 15_000 });
}

export async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}
