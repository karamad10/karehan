import { expect, test, type Page, type TestInfo } from "./support/test";
import path from "node:path";
import { passTwoFactor } from "./support/auth";

const email = process.env.ADMIN_E2E_EMAIL;
const password = process.env.ADMIN_E2E_PASSWORD;

function screenshotPath(testInfo: TestInfo, name: string) {
  const safeName = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  return path.resolve("e2e", "screenshots", testInfo.project.name, `${safeName}.png`);
}

async function capture(page: Page, testInfo: TestInfo, name: string) {
  await page.screenshot({ path: screenshotPath(testInfo, name), fullPage: true, caret: "initial" });
}

async function login(page: Page) {
  if (!email || !password) {
    throw new Error("Set ADMIN_E2E_EMAIL and ADMIN_E2E_PASSWORD to run authenticated admin E2E flows.");
  }

  await page.goto("/login");
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await passTwoFactor(page);
  await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeVisible({ timeout: 15_000 }); // Home runs heavy aggregates
}

test.describe("admin access control", () => {
  test("redirects protected pages to login and captures invalid login", async ({ page }, testInfo) => {
    await page.goto("/users");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "TalentSouq Admin" })).toBeVisible();
    await capture(page, testInfo, "01-login");

    await page.getByPlaceholder("Email").fill("not-an-admin@example.com");
    await page.getByPlaceholder("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/error=invalid/);
    await expect(page.getByText("Invalid email or password.")).toBeVisible();
    await capture(page, testInfo, "02-invalid-login");
  });
});

test.describe("admin dashboard flows", () => {
  test.skip(!email || !password, "Set ADMIN_E2E_EMAIL and ADMIN_E2E_PASSWORD to run authenticated admin flows.");

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("walks every admin section and saves screenshots", async ({ page }, testInfo) => {
    await expect(page.getByRole("complementary").getByRole("link", { name: /TalentSouq/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "People", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "This week" })).toBeVisible();
    await capture(page, testInfo, "03-overview");

    await page.getByRole("link", { name: "People", exact: true }).click();
    await expect(page.getByRole("heading", { name: "People", level: 1 })).toBeVisible();
    await expect(page.getByPlaceholder("Search name or email")).toBeVisible();
    await capture(page, testInfo, "04-users");

    await page.getByPlaceholder("Search name or email").fill("admin");
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(/\/users\?/);
    await expect(page.getByRole("heading", { name: "People", level: 1 })).toBeVisible();
    await capture(page, testInfo, "05-users-filtered");

    await page.getByRole("link", { name: "Jobs", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Jobs", level: 1 })).toBeVisible();
    await expect(page.getByPlaceholder("Search title")).toBeVisible();
    await capture(page, testInfo, "06-jobs");

    await page.getByPlaceholder("Search title").fill("designer");
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(/\/jobs\?/);
    await expect(page.getByRole("heading", { name: "Jobs", level: 1 })).toBeVisible();
    await capture(page, testInfo, "07-jobs-filtered");

    await page.getByRole("link", { name: /^Skills & categories/ }).click();
    await expect(page.getByRole("heading", { name: "Skills & categories", level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Job categories" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "New skills to review", exact: true })).toBeVisible();
    await capture(page, testInfo, "08-content");

    await page.getByRole("link", { name: "Announcements", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Announcements", level: 1 })).toBeVisible();
    await expect(page.getByPlaceholder("Title")).toBeVisible();
    await expect(page.getByPlaceholder("Message")).toBeVisible();
    await capture(page, testInfo, "09-broadcasts");

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "TalentSouq Admin" })).toBeVisible();
    await capture(page, testInfo, "10-signed-out");
  });
});
