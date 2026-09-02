import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabaseServer";
import { setPasswordAction } from "./actions";

const MESSAGES: Record<string, string> = {
  short: "Use at least 8 characters.",
  mismatch: "Those passwords don't match.",
  failed: "That password could not be saved. Try again.",
};

export default async function SetPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // Reached without following a live recovery link.
  if (!user) redirect("/reset-password?error=expired");

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <form action={setPasswordAction} className="w-full max-w-sm bg-surface border border-line rounded-2xl p-6 space-y-4">
        <h1 className="text-2xl font-semibold text-indigoDeep">Choose a password</h1>
        <p className="text-sm text-muted">Setting a password for {user.email}.</p>
        {error && MESSAGES[error] ? <p className="text-sm text-danger">{MESSAGES[error]}</p> : null}
        <input name="password" type="password" required minLength={8} placeholder="New password" className="w-full border border-line rounded-lg px-3 py-2" />
        <input name="confirm" type="password" required minLength={8} placeholder="Confirm password" className="w-full border border-line rounded-lg px-3 py-2" />
        <button type="submit" className="w-full bg-indigo text-white rounded-lg py-2.5 font-semibold">Save password</button>
      </form>
    </div>
  );
}
