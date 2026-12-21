import Link from "next/link";
import { AuthMessage, AuthShell } from "@/components/AuthShell";
import { SubmitButton } from "@/components/SubmitButton";
import { signInAction } from "./actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; updated?: string }> }) {
  const { error, updated } = await searchParams;
  const msg =
    error === "forbidden"
      ? "That account does not have an admin or employer workspace."
      : error === "invalid"
        ? "Invalid email or password."
        : null;
  return (
    <AuthShell eyebrow="Admin" title="TalentSouq Admin" intro="Sign in to look after the app.">
      <form action={signInAction} className="space-y-4">
        {msg ? <AuthMessage tone="error">{msg}</AuthMessage> : null}
        {updated ? <AuthMessage tone="ok">Password saved. Sign in with it below.</AuthMessage> : null}
        <label className="block">
          <span className="field-label">Email</span>
          <input name="email" type="email" required autoComplete="email" placeholder="Email" className="field" />
        </label>
        <label className="block">
          <span className="field-label">Password</span>
          <input name="password" type="password" required autoComplete="current-password" placeholder="Password" className="field" />
        </label>
        <SubmitButton className="w-full" pendingText="Signing in…" doneText={null}>
          Sign in
        </SubmitButton>
        <Link href="/reset-password" className="block text-center text-sm text-primary hover:underline">
          Forgot password, or never set one?
        </Link>
      </form>
    </AuthShell>
  );
}
