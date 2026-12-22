import type { SupabaseClient } from "@supabase/supabase-js";
import type { Page } from "@playwright/test";
import { expect, test } from "./support/test";
import { adminE2EEnv, supabaseAdminForE2E } from "./support/supabase";
import { signIn } from "./support/auth";
import { freshTotp } from "./support/totp";

/**
 * How a new admin gets in (B2): we create the account, nobody knows its
 * password, and they choose one from an emailed link, sign in and scan the QR
 * code. Then the same person forgets that password: a link alone must not be
 * enough to change it once an authenticator protects the login.
 *
 * GUIDE_SHOTS=/some/folder also saves the pictures used in the admin guide.
 */
const MAILPIT = process.env.E2E_MAILPIT_URL ?? "http://127.0.0.1:54324";
const EMAIL = `first-signin-${Date.now()}@talentsouq.test`;
const PASSWORD = "First-Signin-2026!";

async function shot(page: Page, name: string) {
  if (process.env.GUIDE_SHOTS) await page.screenshot({ path: `${process.env.GUIDE_SHOTS}/${name}.png` });
}

/** Opens the newest password link sent to EMAIL, in this same browser. */
async function openEmailedLink(page: Page, sentAfter: number) {
  let link = "";
  await expect(async () => {
    const found = await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${EMAIL}`)}`)).json();
    const mail = (found.messages ?? []).find((m: { Created: string }) => Date.parse(m.Created) >= sentAfter - 2000);
    expect(mail).toBeTruthy();
    const { HTML, Text } = await (await fetch(`${MAILPIT}/api/v1/message/${mail.ID}`)).json();
    link = `${HTML} ${Text}`.match(/https?:\/\/[^\s"'<>)]+\/verify\?[^\s"'<>)]+/)![0].replaceAll("&amp;", "&");
  }).toPass({ timeout: 20_000 });

  // The local Auth server only sends people back to its own site address, so
  // take the one-time code from its answer and finish on the site under test.
  const res = await fetch(link, { redirect: "manual" });
  const code = new URL(res.headers.get("location")!).searchParams.get("code");
  expect(code).toBeTruthy();
  await page.goto(`/auth/callback?code=${code}&next=${encodeURIComponent("/set-password")}`);
  await expect(page.getByRole("heading", { name: "Choose a password" })).toBeVisible();
}

async function requestLink(page: Page) {
  const at = Date.now();
  await page.goto("/reset-password");
  await page.getByPlaceholder("Email").fill(EMAIL);
  await shot(page, "01-ask-for-link");
  await page.getByRole("button", { name: "Send link" }).click();
  await expect(page.getByText("a link is on its way")).toBeVisible();
  await openEmailedLink(page, at);
}

async function choosePassword(page: Page, password: string) {
  await page.getByPlaceholder("New password").fill(password);
  await page.getByPlaceholder("Confirm password").fill(password);
  await page.getByRole("button", { name: "Save password" }).click();
}

test.describe("a new admin's first sign-in", () => {
  test.skip(!adminE2EEnv().canMutate, "Set ADMIN_E2E_SUPABASE_URL, ADMIN_E2E_SUPABASE_SERVICE_ROLE_KEY and ADMIN_E2E_ALLOW_MUTATIONS=1.");
  test.describe.configure({ mode: "serial" });

  let db: SupabaseClient;
  let userId = "";

  test.beforeAll(async () => {
    db = supabaseAdminForE2E();
    const { data, error } = await db.auth.admin.createUser({
      email: EMAIL,
      password: crypto.randomUUID(),
      email_confirm: true,
      user_metadata: { full_name: "New Admin" },
    });
    if (error) throw error;
    userId = data.user.id;
    const { error: roleError } = await db.from("profiles").update({ role: "admin", admin_role: "owner" }).eq("id", userId);
    if (roleError) throw roleError;
  });

  test.afterAll(async () => {
    if (userId) await db.auth.admin.deleteUser(userId);
  });

  test("email link, own password, QR code, admin Home", async ({ page }) => {
    await requestLink(page);
    await choosePassword(page, PASSWORD);
    await expect(page).toHaveURL(/\/login\?updated=1/);

    await signIn(page, EMAIL, PASSWORD);
    await expect(page).toHaveURL(/\/login\/setup-2fa/, { timeout: 15_000 });
    await page.getByRole("button", { name: "Show my QR code" }).click();
    await expect(page.getByAltText("QR code for your authenticator app")).toBeVisible();
    await shot(page, "02-scan-qr-code");
    const secret = (await page.getByTestId("totp-secret").textContent())!.trim();
    await page.getByPlaceholder("123456").fill(await freshTotp(secret));
    await page.getByRole("button", { name: "Finish setup" }).click();
    await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeVisible({ timeout: 15_000 });
  });

  test("with an authenticator set up, an emailed link alone can't change the password", async ({ page }) => {
    await requestLink(page);
    await choosePassword(page, "Changed-By-Link-2026!");
    await expect(page).toHaveURL(/\/set-password\?error=/);

    await signIn(page, EMAIL, PASSWORD);
    await expect(page).toHaveURL(/\/login\/verify/, { timeout: 15_000 });
    await shot(page, "03-code-at-every-sign-in");
  });
});
