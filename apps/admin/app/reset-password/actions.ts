"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabaseServer";

/**
 * Sends a recovery link so an employer who signed up through Google — and so
 * has no password — can set one and sign in here with the same email.
 *
 * Always reports success: whether an address has an account is not something
 * an unauthenticated form should disclose.
 */
export async function sendResetAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) redirect("/reset-password?error=missing");

  const headerStore = await headers();
  const host = headerStore.get("host") ?? "localhost:3000";
  const protocol = headerStore.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const origin = `${protocol}://${host}`;

  const supabase = await supabaseServer();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=${encodeURIComponent("/set-password")}`,
  });

  redirect("/reset-password?sent=1");
}
