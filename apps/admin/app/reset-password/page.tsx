import Link from "next/link";
import { sendResetAction } from "./actions";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string }> }) {
  const { sent, error } = await searchParams;
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <form action={sendResetAction} className="w-full max-w-sm bg-surface border border-line rounded-2xl p-6 space-y-4">
        <h1 className="text-2xl font-semibold text-indigoDeep">Set a password</h1>
        <p className="text-sm text-muted">
          Enter the email you use for TalentSouq and we&apos;ll send you a link to set a password. Use this if you signed up with Google and have never set one.
        </p>
        {sent ? <p className="text-sm text-emerald">If that email has an account, a link is on its way.</p> : null}
        {error === "missing" ? <p className="text-sm text-danger">Enter your email address.</p> : null}
        <input name="email" type="email" required placeholder="Email" className="w-full border border-line rounded-lg px-3 py-2" />
        <button type="submit" className="w-full bg-indigo text-white rounded-lg py-2.5 font-semibold">Send link</button>
        <Link href="/login" className="block text-center text-sm text-indigo">
          Back to sign in
        </Link>
      </form>
    </div>
  );
}
