import type { Session } from "@supabase/supabase-js";
import type { AuthStatus } from "../lib/routeForStatus";

export function deriveStatus(input: {
  initialized: boolean;
  session: Session | null;
  emailConfirmed: boolean;
  recovering?: boolean;
}): AuthStatus {
  if (!input.initialized) return "loading";
  if (!input.session) return "signedOut";
  if (input.recovering) return "recovering";
  return input.emailConfirmed ? "signedIn" : "unverified";
}
