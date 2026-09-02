import Link from "next/link";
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
    <div className="min-h-screen flex items-center justify-center p-4">
      <form action={signInAction} className="w-full max-w-sm bg-surface border border-line rounded-2xl p-6 space-y-4">
        <h1 className="text-2xl font-semibold text-indigoDeep">TalentSouq Admin</h1>
        {msg ? <p className="text-sm text-danger">{msg}</p> : null}
        {updated ? <p className="text-sm text-emerald">Password saved. Sign in with it below.</p> : null}
        <input name="email" type="email" required placeholder="Email" className="w-full border border-line rounded-lg px-3 py-2" />
        <input name="password" type="password" required placeholder="Password" className="w-full border border-line rounded-lg px-3 py-2" />
        <button type="submit" className="w-full bg-indigo text-white rounded-lg py-2.5 font-semibold">Sign in</button>
        <Link href="/reset-password" className="block text-center text-sm text-indigo">
          Forgot password, or never set one?
        </Link>
      </form>
    </div>
  );
}
