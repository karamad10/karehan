import { expect, test, type Page } from "./support/test";
import { adminE2EEnv, createAuthUser, deleteAuthUser, supabaseAdminForE2E } from "./support/supabase";

/**
 * The employer console is multi-tenant: two employers signed into the same app
 * must never see each other's applicants. That isolation is enforced by RLS
 * rather than by query filters, so it is worth testing through the UI.
 */

const env = adminE2EEnv();
const runId = `pw-${Date.now()}`;
const PASSWORD = `Pw-console-${runId}!9a`;

const alpha = { email: `${runId}-alpha@talentsouq.test`, password: PASSWORD, role: "employer" as const, fullName: `PW ${runId} Alpha` };
const beta = { email: `${runId}-beta@talentsouq.test`, password: PASSWORD, role: "employer" as const, fullName: `PW ${runId} Beta` };
const seeker = { email: `${runId}-seeker@talentsouq.test`, password: PASSWORD, role: "job_seeker" as const, fullName: `PW ${runId} Seeker` };

const ids: Record<string, string | undefined> = {};
const jobTitles = { alpha: `PW ${runId} Alpha Role`, beta: `PW ${runId} Beta Role` };

test.describe.configure({ mode: "serial" });
test.skip(!env.canMutate, "Set ADMIN_E2E_SUPABASE_URL, ADMIN_E2E_SUPABASE_SERVICE_ROLE_KEY and ADMIN_E2E_ALLOW_MUTATIONS=1.");

test.beforeAll(async () => {
  const db = supabaseAdminForE2E();
  ids.alpha = (await createAuthUser(db, alpha)).id;
  ids.beta = (await createAuthUser(db, beta)).id;
  ids.seeker = (await createAuthUser(db, seeker)).id;

  // `organizations.id` is a foreign key to `employer_profiles.profile_id`, so an
  // organization's id is its owner's profile id. A trigger may already have
  // created both rows when the employer profile was inserted.
  for (const owner of [ids.alpha, ids.beta]) {
    await db.from("organizations").upsert({ id: owner! });
    await db.from("organization_members").upsert({ organization_id: owner!, user_id: owner!, role: "owner" });
  }

  for (const [tag, owner] of [["alpha", ids.alpha], ["beta", ids.beta]] as const) {
    const { data: job, error } = await db
      .from("jobs")
      .insert({
        employer_id: owner!,
        title: jobTitles[tag],
        category: "Design",
        employment_type: "full_time",
        location_mode: "hybrid",
        location_text: "Riyadh",
        description: "PW fixture",
        status: "active",
        application_deadline: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10),
        is_test_data: true,
        test_data_label: runId,
      })
      .select("id")
      .single();
    if (error) throw error;
    const { error: appError } = await db.from("applications").insert({ job_id: job.id, seeker_id: ids.seeker!, status: "submitted" });
    if (appError) throw appError;
  }
});

test.afterAll(async () => {
  const db = supabaseAdminForE2E();
  const { data: jobs } = await db.from("jobs").select("id").eq("test_data_label", runId);
  for (const job of jobs ?? []) await db.from("applications").delete().eq("job_id", job.id);
  await db.from("jobs").delete().eq("test_data_label", runId);
  for (const id of [ids.alpha, ids.beta, ids.seeker]) await deleteAuthUser(db, id);
});

async function login(page: Page, who: { email: string; password: string }) {
  await page.goto("/login");
  await page.getByPlaceholder("Email").fill(who.email);
  await page.getByPlaceholder("Password").fill(who.password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("an employer signs in to their own console", async ({ page }) => {
  await login(page, alpha);
  await page.waitForURL("**/employer");
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible({ timeout: 15_000 }); // Overview runs heavy aggregates
  await expect(page.getByText(`${alpha.fullName} Co`).first()).toBeVisible();
});

test("one employer never sees another employer's applicants", async ({ page }) => {
  await login(page, alpha);
  await page.waitForURL("**/employer");
  await page.goto("/employer/people");

  const table = page.locator("table.admin-table");
  await expect(table.getByRole("cell", { name: jobTitles.alpha })).toBeVisible();
  await expect(table.getByRole("cell", { name: jobTitles.beta })).toHaveCount(0);
  await expect(page.getByLabel("Job").getByText(jobTitles.beta)).toHaveCount(0);
});

test("an employer cannot reach the platform admin panel", async ({ page }) => {
  await login(page, alpha);
  await page.waitForURL("**/employer");
  await page.goto("/users");
  await expect(page).toHaveURL(/\/login\?error=forbidden/);
});

test("an employer can move an applicant through a stage", async ({ page }) => {
  await login(page, alpha);
  await page.waitForURL("**/employer");
  await page.goto("/employer/people");

  const row = page.locator("table.admin-table tbody tr").first();
  await row.locator("select[name=status]").selectOption("shortlisted");
  await row.getByRole("button", { name: "Save" }).click();
  await expect(page.locator("table.admin-table").getByText("shortlisted").first()).toBeVisible();
});

test("an employer can add a client company", async ({ page }) => {
  await login(page, alpha);
  await page.waitForURL("**/employer");
  await page.goto("/employer/companies");

  await page.locator("#client-name").fill(`PW ${runId} Client`);
  await page.getByRole("button", { name: "Add client" }).click();
  await expect(page.locator("table.admin-table").getByRole("cell", { name: `PW ${runId} Client` })).toBeVisible();
});

test("the Recruiters page lists the owner with their email (read through org_member_emails)", async ({ page }) => {
  await login(page, alpha);
  await page.waitForURL("**/employer");
  await page.goto("/employer/recruiters");
  await expect(page.getByRole("heading", { level: 1, name: "Recruiters" })).toBeVisible();
  await expect(page.getByText(alpha.email).first()).toBeVisible();
  await expect(page.getByText(beta.email)).toHaveCount(0);
});

test("a job seeker is refused at the door", async ({ page }) => {
  await login(page, seeker);
  await expect(page).toHaveURL(/\/login\?error=forbidden/);
});
