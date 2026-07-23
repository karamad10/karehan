import type { Role } from "@talentsouq/shared";

export type AuthStatus = "loading" | "signedOut" | "unverified" | "signedIn" | "recovering" | "suspended";

export function routeForStatus(
  status: AuthStatus,
  role: Role | null,
  onboardingCompleted: boolean | null,
): string | null {
  switch (status) {
    case "loading":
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
