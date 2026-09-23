import type { Session } from "@supabase/supabase-js";
import type { AuthStatus } from "../lib/routeForStatus";

export function deriveStatus(input: {
  initialized: boolean;
  session: Session | null;
  emailConfirmed: boolean;
  recovering?: boolean;
  /**
   * Set while a sign-up (or a blocked sign-in) is waiting on email
   * confirmation. Supabase hands back no session in that case, so without this
   * the user reads as plainly signed out and the guard bounces them back to the
   * role picker — leaving no way to reach the verify screen or resend the code.
   */
  pendingVerificationEmail?: string | null;
}): AuthStatus {
  if (!input.initialized) return "loading";
  if (!input.session) return input.pendingVerificationEmail ? "unverified" : "signedOut";
  if (input.recovering) return "recovering";
  return input.emailConfirmed ? "signedIn" : "unverified";
}
