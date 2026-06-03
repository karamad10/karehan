import type { Session } from "@supabase/supabase-js";
import type { AuthStatus } from "../lib/routeForStatus";

export function deriveStatus(input: {
  initialized: boolean;
  session: Session | null;
  emailConfirmed: boolean;
}): AuthStatus {
  if (!input.initialized) return "loading";
  if (!input.session) return "signedOut";
  return input.emailConfirmed ? "signedIn" : "unverified";
}
