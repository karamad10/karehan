import { expect, test } from "./support/test";
import { adminE2EEnv, createAuthUser, deleteAuthUser, supabaseAdminForE2E } from "./support/supabase";

/**
 * Every page that works without signing in: legal pages, password pages,
 * invitation landing page, the job link fallback and public
 * career pages. None of them may leak into the signed-in admin.
 */

test.describe("public pages", () => {
  test("privacy and terms load for anyone", async ({ page }) => {
    for (const [path, heading] of [["/privacy", /privacy/i], ["/terms", /terms/i]] as const) {
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    }
  });

  test("reset password asks for an email and confirms without saying whether it exists", async ({ page }) => {
    await page.goto("/reset-password");
    await expect(page.getByRole("heading", { name: "Set a password" })).toBeVisible();
    await page.getByPlaceholder("Email").fill(`nobody-${Date.now()}@example.com`);
    await page.getByRole("button", { name: "Send link" }).click();
    await expect(page.getByText("If that email has an account, a link is on its way. Check your spam folder too.")).toBeVisible({ timeout: 15_000 });
  });

  test("set password needs the session a recovery link creates", async ({ page }) => {
    await page.goto("/set-password");
    await expect(page).toHaveURL(/\/login/);
    await page.goto("/reset-password?error=expired");
    await expect(page.getByText("That link has expired.")).toBeVisible();
  });

  test("the sign-in link handler refuses a missing or bad code", async ({ page }) => {
    await page.goto("/auth/callback");
    await expect(page).toHaveURL(/\/login\?error=invalid/);
    await page.goto("/auth/callback?code=not-a-real-code&next=//evil.example");
    await expect(page).toHaveURL(/\/reset-password\?error=expired/);
  });

  test("an invitation link explains how to join, and says when the code is missing", async ({ page }) => {
    await page.goto("/invite");
    await expect(page.getByText("This link is missing its invitation code.")).toBeVisible();
    await page.goto("/invite?token=abc123");
    await expect(page.getByRole("link", { name: "Open in the app" })).toBeVisible();
    await expect(page.getByRole("link", { name: "iPhone" })).toBeVisible();
  });


  test("a shared job link shows the app download page", async ({ page }) => {
    const res = await page.goto("/jobs/00000000-0000-4000-8000-000000000000");
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator('a[href*="apps.apple.com"]')).toBeVisible();
    await expect(page.locator('a[href*="play.google.com"]')).toBeVisible();
  });

  test("security headers are on, and the framework isn't announced", async ({ request }) => {
    for (const path of ["/login", "/privacy"]) {
      const h = (await request.get(path, { maxRedirects: 0 })).headers();
      expect(h["x-content-type-options"], path).toBe("nosniff");
      expect(h["x-frame-options"], path).toBe("DENY");
      expect(h["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
      expect(h["permissions-policy"], path).toContain("camera=()");
      expect(h["content-security-policy"], path).toBe("script-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
      expect(h["x-robots-tag"], path).toContain("noindex");
      expect(h["x-powered-by"], path).toBeUndefined();
    }
  });

  test("public pages never open the admin", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe("public career pages", () => {
  const env = adminE2EEnv();
  test.skip(!env.canMutate, "Needs the local database (ADMIN_E2E_ALLOW_MUTATIONS=1).");

  const runId = `pw-career-${Date.now()}`;
  const slug = runId;
  let employerId: string | undefined;

  test.beforeAll(async () => {
    const db = supabaseAdminForE2E();
    employerId = (await createAuthUser(db, { email: `${runId}@talentsouq.test`, password: `Pw-${runId}!9a`, role: "employer", fullName: `PW ${runId}` })).id;
    const { error } = await db
      .from("employer_profiles")
      .update({ career_page_enabled: true, career_page_slug: slug, career_page_headline: "Build with us" })
      .eq("profile_id", employerId);
    if (error) throw error;
    const { error: jobError } = await db.from("jobs").insert({
      employer_id: employerId,
      title: `PW ${runId} Engineer`,
      employment_type: "full_time",
      location_mode: "remote",
      description: "PW fixture",
      status: "active",
      application_deadline: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10),
      // Test data never shows on public pages, so this fixture is a real-looking job;
      // deleting the employer afterwards removes it.
    });
    if (jobError) throw jobError;
  });

  test.afterAll(async () => {
    if (employerId) await deleteAuthUser(supabaseAdminForE2E(), employerId);
  });

  test("an enabled career page shows the company and its live jobs", async ({ page }) => {
    const res = await page.goto(`/careers/${slug}`);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(`PW ${runId}`);
    await expect(page.getByText(`PW ${runId} Engineer`)).toBeVisible();
  });

  test("an unknown or switched-off career page is a 404", async ({ page }) => {
    // Request only (no browser page): a 404 in the browser is logged as a console error.
    expect((await page.request.get(`/careers/${slug}-nope`)).status()).toBe(404);
    // The page is cached for 5 minutes, so check the switched-off case on a slug never served before.
    await supabaseAdminForE2E().from("employer_profiles").update({ career_page_enabled: false, career_page_slug: `${slug}-off` }).eq("profile_id", employerId!);
    expect((await page.request.get(`/careers/${slug}-off`)).status()).toBe(404);
  });
});
