import Link from "next/link";
import { AuthMessage, AuthShell } from "@/components/AuthShell";
import { SubmitButton } from "@/components/SubmitButton";
import { sendResetAction } from "./actions";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string }> }) {
  const { sent, error } = await searchParams;
  return (
    <AuthShell
      title="Set a password"
      intro="Enter the email you use for TalentSouq and we'll send you a link to set a password. Use this if you signed up with Google and have never set one."
    >
      <form action={sendResetAction} className="space-y-4">
        {sent ? <AuthMessage tone="ok">If that email has an account, a link is on its way. Check your spam folder too.</AuthMessage> : null}
        {error === "missing" ? <AuthMessage tone="error">Enter your email address.</AuthMessage> : null}
        {error === "expired" ? <AuthMessage tone="error">That link has expired. Ask for a new one below.</AuthMessage> : null}
        <label className="block">
          <span className="field-label">Email</span>
          <input name="email" type="email" required autoComplete="email" placeholder="Email" className="field" />
        </label>
        <SubmitButton className="w-full" pendingText="Sending…" doneText={null}>
          Send link
        </SubmitButton>
        <Link href="/login" className="block text-center text-sm text-primary hover:underline">
          Back to sign in
        </Link>
      </form>
    </AuthShell>
  );
}
