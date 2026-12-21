import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabaseServer";
import { AuthMessage, AuthShell } from "@/components/AuthShell";
import { SubmitButton } from "@/components/SubmitButton";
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
    <AuthShell title="Choose a password" intro={`Setting a password for ${user.email}.`}>
      <form action={setPasswordAction} className="space-y-4">
        {error && MESSAGES[error] ? <AuthMessage tone="error">{MESSAGES[error]}</AuthMessage> : null}
        <label className="block">
          <span className="field-label">New password</span>
          <input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="New password" className="field" />
          <span className="field-hint">At least 8 characters.</span>
        </label>
        <label className="block">
          <span className="field-label">Confirm password</span>
          <input name="confirm" type="password" required minLength={8} autoComplete="new-password" placeholder="Confirm password" className="field" />
        </label>
        <SubmitButton className="w-full" pendingText="Saving…" doneText={null}>
          Save password
        </SubmitButton>
      </form>
    </AuthShell>
  );
}
