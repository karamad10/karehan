// Maps raw Supabase/GoTrue auth error strings to friendly, user-facing copy.
// Keeps secrets/enumeration vague (e.g. wrong password vs unknown email both
// read the same). Falls back to the raw message so we never hide real info.
export function authErrorMessage(raw?: string | null): string {
  const m = (raw ?? "").toLowerCase();
  if (!m) return "Something went wrong. Please try again.";
  if (m.includes("invalid login credentials")) return "Incorrect email or password.";
  if (m.includes("email not confirmed")) return "Please confirm your email before signing in.";
  if (m.includes("already registered") || m.includes("already been registered") || m.includes("user already exists"))
    return "That email is already registered. Try logging in instead.";
  if (m.includes("rate limit") || m.includes("too many") || m.includes("for security purposes"))
    return "Too many attempts. Please wait a minute and try again.";
  if (m.includes("password should be at least") || m.includes("password is too short"))
    return "Password must be at least 8 characters.";
  if (m.includes("unable to validate email") || m.includes("invalid email") || m.includes("invalid format"))
    return "Please enter a valid email address.";
  if (m.includes("weak password") || m.includes("pwned"))
    return "Please choose a stronger password.";
  if (m.includes("network") || m.includes("failed to fetch") || m.includes("fetch"))
    return "Network error. Check your connection and try again.";
  if (m.includes("error sending confirmation email") || m.includes("invalid `to` field"))
    return "We couldn't send the confirmation email. Use a real inbox address and try again.";
  if (
    m.includes("invalid_client")
    || m.includes("client secret")
    || m.includes("provider is not enabled")
    || m.includes("unsupported provider")
    || m.includes("unable to exchange external code")
  )
    return "This sign-in provider is temporarily unavailable. Please try another sign-in method.";
  return raw ?? "Something went wrong. Please try again.";
}

// Sentinel returned by sign-up when the email already exists (GoTrue hides this
// to prevent enumeration; we detect it from an empty identities array).
export const EMAIL_ALREADY_REGISTERED = "That email is already registered. Try logging in instead.";
