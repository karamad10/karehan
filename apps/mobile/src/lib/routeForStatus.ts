import type { Role } from "@talentsouq/shared";

// "profileError" is signed in, but the profiles row that decides role and
// onboarding could not be read. It owns no route: RootLayout renders a retry
// screen for it, because there is nowhere meaningful to navigate to without a
// role.
export type AuthStatus =
  | "loading"
  | "signedOut"
  | "unverified"
  | "signedIn"
  | "recovering"
  | "suspended"
  | "profileError";

export function routeForStatus(
  status: AuthStatus,
  role: Role | null,
  onboardingCompleted: boolean | null,
): string | null {
  switch (status) {
    case "loading":
    case "profileError":
      return null;
    case "signedOut":
      return "/(auth)/role";
    case "unverified":
      return "/(verify)/verify-email";
    case "recovering":
      return "/(auth)/set-new-password";
    case "suspended":
      return "/(suspended)";
    case "signedIn":
      if (!onboardingCompleted) {
        return role === "employer"
          ? "/(employer)/company-setup"
          : "/(seeker)/profile-setup";
      }
      return role === "employer" ? "/(employer)/home" : "/(seeker)/home";
  }
}
