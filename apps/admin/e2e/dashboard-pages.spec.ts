import { expect, test } from "./support/test";
import { loginAsAdmin } from "./support/auth";

/**
 * Every page in the admin menu opens, shows its title and its main content,
 * and logs no errors (the support/test guard fails the test on any console
 * error). Also the phone layout: the menu opens and navigates.
 */
const PAGES: { link: RegExp; path: string; heading: string; shows: string }[] = [
  { link: /^Reports/, path: "/reports", heading: "Reports", shows: "Waiting" },
  { link: /^People$/, path: "/users", heading: "People", shows: "Everyone" },
  { link: /^Jobs$/, path: "/jobs", heading: "Jobs", shows: "All jobs" },
  { link: /^Skills & categories/, path: "/content", heading: "Skills & categories", shows: "Job categories" },
  { link: /^Insights$/, path: "/analytics", heading: "Insights", shows: "From application to hire" },
  { link: /^Announcements$/, path: "/broadcasts", heading: "Announcements", shows: "Sent before" },
  { link: /^App settings$/, path: "/settings", heading: "App settings", shows: "Features in the app" },
  { link: /^App status$/, path: "/health", heading: "App status", shows: "Maintenance mode" },
  { link: /^Activity$/, path: "/activity", heading: "Activity", shows: "Activity log" },
  { link: /^Running costs$/, path: "/costs", heading: "Running costs", shows: "Free" },
  { link: /^Testers$/, path: "/testers", heading: "Testers", shows: "Testers" },
  { link: /^Test data$/, path: "/test-data", heading: "Test data", shows: "Delete all test data" },
];

test.describe("every admin page", () => {
  test.skip(!process.env.ADMIN_E2E_EMAIL, "Set ADMIN_E2E_EMAIL and ADMIN_E2E_PASSWORD.");

  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  test("Home shows the to-do list, this week's numbers and the newest people and jobs", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "This week" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Newest people" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Newest jobs" })).toBeVisible();
  });

  for (const p of PAGES) {
    test(`${p.heading} opens from the menu`, async ({ page }) => {
      await page.getByRole("navigation", { name: "Admin sections" }).getByRole("link", { name: p.link }).click();
      await expect(page).toHaveURL(new RegExp(`${p.path}(\\?|$)`));
      await expect(page.getByRole("heading", { level: 1, name: p.heading })).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText(p.shows, { exact: false }).first()).toBeVisible();
    });
  }

  test("Insights switches its time range", async ({ page }) => {
    await page.goto("/analytics");
    await page.getByRole("link", { name: "7 days" }).click();
    await expect(page).toHaveURL(/range=7|days=7|7d/);
    await expect(page.getByRole("heading", { level: 1, name: "Insights" })).toBeVisible();
  });

  test("Insights shows income in dirhams, and Home names the plans people pay for", async ({ page }) => {
    const plans = /No paid plans yet|\d+ (Starter|Professional|Business|Basic|Premium|Recruiter)/;
    await expect(page.getByText(plans).first()).toBeVisible();
    await page.goto("/analytics");
    await expect(page.getByText(/^AED [\d,.]+$/).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/^SAR /)).toHaveCount(0);
    await expect(page.getByText(plans).first()).toBeVisible();
  });

  test("the People tabs filter by type", async ({ page }) => {
    await page.goto("/users");
    await page.getByRole("link", { name: /^Employers/ }).click();
    await expect(page).toHaveURL(/role=employer/);
    await expect(page.getByRole("cell", { name: "Job seeker" })).toHaveCount(0);
  });
});

test.describe("phone layout", () => {
  test.skip(!process.env.ADMIN_E2E_EMAIL, "Set ADMIN_E2E_EMAIL and ADMIN_E2E_PASSWORD.");
  test.use({ viewport: { width: 390, height: 844 } });

  test("the menu opens and takes you to a page", async ({ page }) => {
    await loginAsAdmin(page);
    await page.getByRole("button", { name: /menu/i }).first().click();
    const menu = page.getByRole("dialog", { name: "Menu" });
    await expect(menu).toBeVisible();
    await menu.getByRole("link", { name: /^Jobs$/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Jobs" })).toBeVisible({ timeout: 15_000 });
  });
});
