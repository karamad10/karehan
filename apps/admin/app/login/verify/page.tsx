import { AuthMessage, AuthShell } from "@/components/AuthShell";
import { SubmitButton } from "@/components/SubmitButton";
import { signOutAction } from "../actions";
import { verifyCodeAction } from "../two-factor-actions";

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const msg =
    error === "code"
      ? "That code didn't match. Wait for the next one and try again."
      : error === "format"
        ? "Type the 6-digit code from your authenticator app."
        : null;
  return (
    <AuthShell eyebrow="Admin" title="Enter your code" intro="Open your authenticator app and type the 6-digit code for TalentSouq.">
      <form action={verifyCodeAction} className="space-y-4">
        {msg ? <AuthMessage tone="error">{msg}</AuthMessage> : null}
        <label className="block">
          <span className="field-label">6-digit code</span>
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,7}"
            maxLength={7}
            required
            autoFocus
            placeholder="123456"
            className="field tracking-widest"
          />
        </label>
        <SubmitButton className="w-full" pendingText="Checking…" doneText={null}>
          Continue
        </SubmitButton>
      </form>
      <form action={signOutAction} className="mt-4 text-center">
        <button type="submit" className="text-sm text-primary hover:underline">
          Sign out
        </button>
      </form>
      <p className="mt-4 text-center text-xs text-muted">Lost your phone? Ask the other owner to reset your two-factor login.</p>
    </AuthShell>
  );
}
