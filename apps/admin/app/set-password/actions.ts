"use server";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabaseServer";

export async function setPasswordAction(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (password.length < 8) redirect("/set-password?error=short");
  if (password !== confirm) redirect("/set-password?error=mismatch");

  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // The recovery link established the session; without it there is nothing to update.
  if (!user) redirect("/reset-password?error=expired");

  const { error } = await supabase.auth.updateUser({ password });
  if (error) redirect("/set-password?error=failed");

  // Sign out so the new password is actually exercised on the way back in, and
  // so the login action routes them to the right console.
  await supabase.auth.signOut();
  redirect("/login?updated=1");
}
