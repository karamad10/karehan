import type { Role } from "@karehan/shared";

export type AuthStatus = "loading" | "signedOut" | "unverified" | "signedIn" | "recovering" | "suspended";

export function routeForStatus(status: AuthStatus, role: Role | null): string | null {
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
      return role === "employer" ? "/(employer)/dashboard" : "/(seeker)/jobs";
  }
}
