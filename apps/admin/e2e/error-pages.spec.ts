// Not ./support/test: that one fails when a page logs an error, which is the point here.
import { expect, test } from "@playwright/test";
import { loginAsAdmin } from "./support/auth";

/** What people see when a page is missing or breaks: our own page, with a way on. */

test("a career page that doesn't exist says so, without a link to the team's sign-in", async ({ page }) => {
  const res = await page.goto("/careers/no-such-company-e2e");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "Career page not found" })).toBeVisible();
  await expect(page.getByRole("link")).toHaveCount(0);
});

test("a page that breaks keeps the menu, is reported, and works again after Try again", async ({ page }) => {
  test.skip(!process.env.ADMIN_E2E_EMAIL, "Set ADMIN_E2E_EMAIL and ADMIN_E2E_PASSWORD.");
  test.skip(Boolean(process.env.ADMIN_E2E_BASE_URL), "needs the test build's made-up Sentry address");
  await page.route("**/api/1/envelope/**", (route) => route.fulfill({ status: 200, json: {} }));
  await loginAsAdmin(page);

  // Signed in, an unknown address is our own page too (signed out, it goes to the sign-in page).
  expect((await page.goto("/no-such-page-e2e"))?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  await page.getByRole("link", { name: "Back to the start" }).click();
  await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeVisible({ timeout: 15_000 });

  // One value on the page arrives as something React can't show, so drawing the page fails.
  await page.route(/\/settings\?.*_rsc=/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replaceAll('"Features in the app"', '{"e2e":1}') });
  });
  const reported = page.waitForRequest((r) => r.url().includes("/api/1/envelope/") && (r.postData() ?? "").includes('"exception"'));
  const menu = page.getByRole("navigation", { name: "Admin sections" });
  await menu.getByRole("link", { name: /^App settings$/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "This page couldn't load" })).toBeVisible({ timeout: 15_000 });
  await expect(menu).toBeVisible();
  await reported;

  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "App settings" })).toBeVisible({ timeout: 15_000 });
});
