import { signInAction } from "./actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const msg = error === "forbidden" ? "That account is not an admin." : error === "invalid" ? "Invalid email or password." : null;
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <form action={signInAction} className="w-full max-w-sm bg-surface border border-line rounded-2xl p-6 space-y-4">
        <h1 className="text-2xl font-semibold text-indigoDeep">TalentSouq Admin</h1>
        {msg ? <p className="text-sm text-danger">{msg}</p> : null}
        <input name="email" type="email" required placeholder="Email" className="w-full border border-line rounded-lg px-3 py-2" />
        <input name="password" type="password" required placeholder="Password" className="w-full border border-line rounded-lg px-3 py-2" />
        <button type="submit" className="w-full bg-indigo text-white rounded-lg py-2.5 font-semibold">Sign in</button>
      </form>
    </div>
  );
}
