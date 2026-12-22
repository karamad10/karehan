import { AuthShell } from "@/components/AuthShell";
import { signOutAction } from "../actions";
import { SetupTwoFactor } from "./SetupTwoFactor";

export default function SetupTwoFactorPage() {
  return (
    <AuthShell
      eyebrow="Admin"
      title="Protect your admin login"
      intro="The admin site can see every CV and change prices, so it needs a code from your phone as well as your password. This takes 2 minutes, once."
    >
      <SetupTwoFactor />
      <form action={signOutAction} className="mt-4 text-center">
        <button type="submit" className="text-sm text-primary hover:underline">
          Sign out
        </button>
      </form>
    </AuthShell>
  );
}
