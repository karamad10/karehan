"use server";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabaseServer";

// Two-factor sign-in for the admin site (B2). Supabase Auth MFA with an
// authenticator app (TOTP): Google Authenticator, Microsoft Authenticator,
// 1Password… After the password the session is aal1; a correct code raises it
// to aal2, which requireAdmin() insists on.

export type SetupState = {
  factorId?: string;
  qrCode?: string;
  secret?: string;
  error?: string;
};

const CODE = /^\d{6}$/;

function readCode(formData: FormData) {
  return String(formData.get("code") ?? "").replace(/\s+/g, "");
}

/** Signed in as an admin (any assurance level), or sent back to the login page. */
async function adminSession() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single<{ role: string }>();
  if (profile?.role !== "admin") redirect("/login?error=forbidden");
  return supabase;
}

/** The code screen: checks a code against the admin's authenticator app. */
export async function verifyCodeAction(formData: FormData) {
  const supabase = await adminSession();
  const code = readCode(formData);
  if (!CODE.test(code)) redirect("/login/verify?error=format");
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const factor = factors?.totp.find((f) => f.status === "verified");
  if (!factor) redirect("/login/setup-2fa");
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (error) redirect("/login/verify?error=code");
  redirect("/");
}

/**
 * Setup, step 1: a new authenticator secret and its QR code. Leftover
 * half-finished setups are removed first, so trying again never piles up.
 */
export async function startSetupAction(): Promise<SetupState> {
  const supabase = await adminSession();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  if (factors?.totp.some((f) => f.status === "verified")) redirect("/login/verify");
  for (const f of factors?.all ?? []) {
    if (f.factor_type === "totp" && f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    // Named explicitly: Supabase otherwise takes it from the project's Site
    // URL, which is the app link (talentsouq://) with no host, and enrolment
    // then fails with "Error generating QR Code".
    issuer: "TalentSouq",
    friendlyName: `TalentSouq admin ${new Date().toISOString().slice(0, 10)}`,
  });
  if (error || !data) {
    console.error("admin 2FA enroll failed:", error?.message);
    return { error: "Couldn't start the setup. Try again in a minute." };
  }
  return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
}

/** Setup, step 2: the first code from the app proves it's set up, and signs in. */
export async function finishSetupAction(prev: SetupState, formData: FormData): Promise<SetupState> {
  const supabase = await adminSession();
  const code = readCode(formData);
  const factorId = prev.factorId;
  if (!factorId) return { error: "Start the setup again." };
  if (!CODE.test(code)) return { ...prev, error: "Type the 6-digit code from the app." };
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return { ...prev, error: "That code didn't match. Wait for the next one and try again." };
  redirect("/");
}
