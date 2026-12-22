import { createContext, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Platform } from "react-native";
import type { Session } from "@supabase/supabase-js";
import type { AccountKind, Role, SignupRole } from "@talentsouq/shared";
import { authErrorMessage, EMAIL_ALREADY_REGISTERED } from "@talentsouq/shared";
import { supabase } from "../lib/supabase";
import { deriveStatus } from "./deriveStatus";
import type { AuthStatus } from "../lib/routeForStatus";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Crypto from "expo-crypto";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { makeRedirectUri } from "expo-auth-session";
import { oauthProviderFor, type SocialButton } from "./socialSignIn";
import { authExchangeFor, authParamsFromUrl, isRecoveryLink } from "./authLinking";
import { savePendingOAuthRole, takePendingOAuthRole } from "./pendingOAuthRole";
import { clearPendingVerification, loadPendingVerification, savePendingVerification } from "./pendingVerification";

type AuthValue = {
  status: AuthStatus;
  role: Role | null;
  onboardingCompleted: boolean | null;
  userId: string | null;
  /** Retry the profile load after a "profileError" status. */
  retryProfileLoad: () => void;
  signUpWithEmail: (
    email: string,
    password: string,
    role: SignupRole,
    accountKind?: AccountKind,
    fullName?: string,
    /** Seekers: false when they switched the job match emails off at sign-up. */
    jobMatchEmail?: boolean,
  ) => Promise<{ error?: string }>;
  signInWithEmail: (email: string, password: string) => Promise<{ error?: string }>;
  requestPasswordReset: (email: string) => Promise<{ error?: string }>;
  /** The address a sign-up is waiting on, so the verify screen can offer a resend without a route param. */
  pendingVerificationEmail: string | null;
  resendVerification: (email: string) => Promise<{ error?: string }>;
  verifyEmailOtp: (email: string, token: string) => Promise<{ error?: string }>;
  setNewPassword: (password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  /** Ends every session of this account on every device (B6). */
  signOutEverywhere: () => Promise<void>;
  deleteAccount: () => Promise<{ error?: string }>;
  completeOnboarding: () => Promise<{ error?: string }>;
  signInWithOAuth: (b: SocialButton, role?: SignupRole) => Promise<{ error?: string }>;
  /** Switch the signed-in user's job match emails off (sign-up choice after Apple/Google). */
  turnOffJobMatchEmails: () => Promise<void>;
};

export const AuthContext = createContext<AuthValue | null>(null);

/** The `profiles` row that decides where a signed-in user is routed. */
type LoadedProfile = {
  userId: string;
  role: Role;
  onboardingCompleted: boolean;
  accountStatus: string | null;
};

/** The device's IANA zone ("Asia/Damascus"), or null if the runtime cannot say. */
function deviceTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

function errorCode(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error
    ? String((error as { code?: unknown }).code)
    : undefined;
}

function appleFullName(credential: AppleAuthentication.AppleAuthenticationCredential) {
  const fullName = credential.fullName;
  if (!fullName) return null;
  const formatted = AppleAuthentication.formatFullName(fullName).trim();
  return {
    full_name: formatted || [fullName.givenName, fullName.familyName].filter(Boolean).join(" ").trim(),
    given_name: fullName.givenName,
    family_name: fullName.familyName,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [initialized, setInitialized] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [recovering, setRecovering] = useState(false);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  // The profile carries the id of the user it was loaded for, so "is this
  // loaded?" is a comparison against the current session rather than a separate
  // flag that has to be cleared in step with it. Signing out therefore needs no
  // reset: a profile for someone else simply stops matching.
  const [profile, setProfile] = useState<LoadedProfile | null>(null);
  const [profileFailedFor, setProfileFailedFor] = useState<string | null>(null);
  const [profileAttempt, setProfileAttempt] = useState(0);
  const handledUrlRef = useRef<string | null>(null);
  const touchedActivityFor = useRef<string | null>(null);

  const applyPendingOAuthRole = useCallback(async () => {
    const pendingRole = await takePendingOAuthRole();
    if (!pendingRole) return;
    const { data, error } = await supabase.rpc("set_initial_social_signup_role", {
      requested_role: pendingRole,
    });
    if (error) throw error;
    setProfile((prev) => (prev ? { ...prev, role: data as Role } : prev));
  }, []);

  const createSessionFromUrl = useCallback(async (url: string | null): Promise<string | undefined> => {
    if (!url || handledUrlRef.current === url) return;
    const params = authParamsFromUrl(url);
    const exchange = authExchangeFor(params);
    if (exchange.kind === "none" && !params.errorCode) return;
    handledUrlRef.current = url;

    if (params.errorCode) {
      const message = params.errorDescription ?? params.errorCode;
      console.warn("Auth callback failed", message);
      handledUrlRef.current = null;
      return message;
    }
    if (exchange.kind === "none") {
      // Access token without a refresh token (and no code) — not exchangeable.
      const message = "The sign-in callback did not include a valid session. Please try again.";
      console.warn("Auth callback missing exchangeable tokens");
      handledUrlRef.current = null;
      return message;
    }

    const result = exchange.kind === "session"
      ? await supabase.auth.setSession({
        access_token: exchange.accessToken,
        refresh_token: exchange.refreshToken,
      })
      : await supabase.auth.exchangeCodeForSession(exchange.code);

    if (result.error) {
      console.warn("Auth callback session exchange failed", result.error.message);
      handledUrlRef.current = null;
      return result.error.message;
    }
    if (result.data.session) {
      void clearPendingVerification();
      setPendingVerificationEmail(null);
      try {
        await applyPendingOAuthRole();
      } catch (error) {
        const message = error instanceof Error ? error.message : "Could not finish account setup.";
        console.warn("Auth callback role setup failed", message);
        handledUrlRef.current = null;
        return message;
      }
      setSession(result.data.session);
    }
    if (isRecoveryLink(params)) setRecovering(true);
  }, [applyPendingOAuthRole]);

  useEffect(() => {
    // Both reads gate the first paint. The pending-verification address decides
    // whether "no session" means "signed out" or "waiting on a code", and
    // resolving it after `initialized` would flash the role picker in between.
    void Promise.all([supabase.auth.getSession(), loadPendingVerification()]).then(([{ data }, pending]) => {
      setSession(data.session);
      setPendingVerificationEmail(data.session?.user?.email_confirmed_at ? null : pending);
      setInitialized(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => {
      setSession(s);
      // A confirmed session settles the question for good, whatever route got
      // the user there (the emailed link, the OTP, a later sign-in). Otherwise
      // a stale pending address could outlive the account it belonged to and
      // pin the user to the verify screen.
      if (s?.user?.email_confirmed_at) {
        void clearPendingVerification();
        setPendingVerificationEmail(null);
      }
      if (e === "PASSWORD_RECOVERY") setRecovering(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    Linking.getInitialURL().then(createSessionFromUrl);
    const sub = Linking.addEventListener("url", ({ url }) => {
      void createSessionFromUrl(url);
    });
    return () => sub.remove();
  }, [createSessionFromUrl]);

  const sessionUserId = session?.user?.id ?? null;

  /**
   * Load the profile row that decides the user's role, onboarding state and
   * account status.
   *
   * Keyed on the user *id*, not on the session object. `onAuthStateChange`
   * hands us a brand-new `Session` on TOKEN_REFRESHED, USER_UPDATED, SIGNED_IN
   * and on every return from the background — roughly hourly, plus every app
   * resume. When this effect was keyed on `[session]` each of those cleared
   * `profileLoaded`, which flipped `effectiveStatus` back to "loading", which
   * made RootLayout swap the whole `<Slot />` for the boot screen and then
   * remount the navigator from scratch. That is the blank screen that appeared
   * "randomly here and there", and the reason the app sometimes jumped back to
   * a different tab on its own. The token refreshing says nothing about who the
   * user is, so it must not re-gate the UI.
   */
  useEffect(() => {
    if (!sessionUserId) return;

    let cancelled = false;
    const uid = sessionUserId;

    // A freshly created account can reach this before the profiles row trigger
    // has committed, and a phone that just woke up can miss the first request
    // outright. Both used to strand the user on the boot spinner forever,
    // because a null role kept `effectiveStatus` pinned to "loading" with
    // nothing left to retry it. Retry a few times, then surface a real failure
    // the UI can offer a retry button for.
    const load = async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        const { data, error } = await supabase
          .from("profiles")
          .select("role, status, onboarding_completed")
          .eq("id", uid)
          .maybeSingle();
        if (cancelled) return;
        if (!error && data?.role) {
          setProfile({
            userId: uid,
            role: data.role as Role,
            onboardingCompleted: data.onboarding_completed ?? false,
            accountStatus: data.status ?? null,
          });
          setProfileFailedFor(null);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
        if (cancelled) return;
      }
      setProfileFailedFor(uid);
    };

    void load();

    // Bump last_active_at once per app session ("actively using the app") so the
    // employer directory can rank active candidates higher, and record the
    // device's time zone so notifications that name a time (an interview) are
    // written in the user's own zone. Best-effort: never blocks sign-in.
    if (touchedActivityFor.current !== uid) {
      touchedActivityFor.current = uid;
      // A query is only sent once it is awaited or given a .then(). This used to
      // be `void supabase…`, which never left the phone.
      supabase
        .from("profiles")
        .update({ last_active_at: new Date().toISOString(), timezone: deviceTimeZone() })
        .eq("id", uid)
        .then(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [sessionUserId, profileAttempt]);

  /**
   * Keep the loaded profile fresh without ever un-gating the UI.
   *
   * The gating load above deliberately runs only when the user changes, which
   * is what stopped the boot screen from reappearing mid-session. But role,
   * onboarding and — most importantly — account status can change on the server
   * while the app is open, and the old per-session reload was what noticed. So
   * re-read it whenever the token changes (a refresh, an app resume), and only
   * ever *replace* the value. Never clear it, never fall back to "loading":
   * until the new read lands, the last known profile stays in effect.
   */
  const accessToken = session?.access_token ?? null;
  useEffect(() => {
    if (!sessionUserId || !accessToken) return;
    let cancelled = false;
    void (async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("role, status, onboarding_completed")
        .eq("id", sessionUserId)
        .maybeSingle();
      if (cancelled || error || !data?.role) return;
      setProfile((prev) => {
        const next: LoadedProfile = {
          userId: sessionUserId,
          role: data.role as Role,
          onboardingCompleted: data.onboarding_completed ?? false,
          accountStatus: data.status ?? null,
        };
        // Only the gating load may introduce a profile; this one refreshes the
        // one already in hand, so a slow response cannot resurrect a signed-out
        // user or a previous account.
        if (!prev || prev.userId !== sessionUserId) return prev;
        const unchanged =
          prev.role === next.role
          && prev.onboardingCompleted === next.onboardingCompleted
          && prev.accountStatus === next.accountStatus;
        return unchanged ? prev : next;
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionUserId, accessToken]);

  const retryProfileLoad = useCallback(() => {
    setProfileFailedFor(null);
    setProfileAttempt((n) => n + 1);
  }, []);

  // Only counts when it belongs to *this* user, so a signed-out or swapped
  // session is never served the previous account's role. Once it matches, a
  // later token refresh leaves it alone and the navigator stays mounted.
  const loaded = profile && profile.userId === sessionUserId ? profile : null;
  const role = loaded?.role ?? null;
  const onboardingCompleted = loaded?.onboardingCompleted ?? null;

  const emailConfirmed = !!session?.user?.email_confirmed_at;
  const status = deriveStatus({ initialized, session, emailConfirmed, recovering, pendingVerificationEmail });
  const effectiveStatus =
    status === "signedIn" && !loaded
      ? (profileFailedFor === sessionUserId ? "profileError" : "loading")
    : status === "signedIn" && loaded?.accountStatus === "suspended" ? "suspended"
    : status;

  const value: AuthValue = {
    status: effectiveStatus,
    role,
    onboardingCompleted,
    userId: sessionUserId,
    retryProfileLoad,
    pendingVerificationEmail,
    signUpWithEmail: async (email, password, role, accountKind, fullName, jobMatchEmail) => {
      const cleanEmail = email.trim().toLowerCase();
      // emailRedirectTo deep-links the confirmation email back into the app so
      // tapping the link confirms and signs the user in on-device.
      const emailRedirectTo = makeRedirectUri({ scheme: "talentsouq", path: "verify-email" });
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        // `account_kind` is read by handle_new_user() to stamp the employer
        // profile, so an individual recruiter is one from their first row
        // rather than after an extra step they might never take.
        options: {
          // handle_new_user() copies full_name onto the profile row.
          data: {
            role,
            ...(accountKind ? { account_kind: accountKind } : {}),
            ...(fullName?.trim() ? { full_name: fullName.trim().slice(0, 120) } : {}),
            // Read by email_prefs_from_signup() (migration 20261209120000): the profile starts with the emails off.
            ...(jobMatchEmail === false ? { job_match_email: false } : {}),
          },
          emailRedirectTo,
        },
      });
      if (error) return { error: authErrorMessage(error.message) };
      // GoTrue hides "already registered" to prevent enumeration: it returns a
      // user with an empty identities array instead of an error.
      if (data.user && (data.user.identities?.length ?? 0) === 0) {
        return { error: EMAIL_ALREADY_REGISTERED };
      }
      // No session means the project requires confirmation. Remember who we are
      // waiting on so the guard can route to the verify screen — which owns the
      // code field and the resend button — instead of the role picker.
      if (!data.session) {
        await savePendingVerification(cleanEmail);
        setPendingVerificationEmail(cleanEmail);
      }
      return {};
    },
    signInWithEmail: async (email, password) => {
      const cleanEmail = email.trim().toLowerCase();
      const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      // An unconfirmed account is not a dead end: park it as pending so the user
      // lands on the verify screen with a resend button instead of reading the
      // same rejection over and over on the login form.
      if (error && /email not confirmed/i.test(error.message)) {
        await savePendingVerification(cleanEmail);
        setPendingVerificationEmail(cleanEmail);
      }
      return { error: error ? authErrorMessage(error.message) : undefined };
    },
    requestPasswordReset: async (email) => {
      const redirectTo = makeRedirectUri({ scheme: "talentsouq", path: "set-new-password" });
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo });
      return { error: error ? authErrorMessage(error.message) : undefined };
    },
    resendVerification: async (email) => {
      const emailRedirectTo = makeRedirectUri({ scheme: "talentsouq", path: "verify-email" });
      const { error } = await supabase.auth.resend({ type: "signup", email: email.trim().toLowerCase(), options: { emailRedirectTo } });
      return { error: error ? authErrorMessage(error.message) : undefined };
    },
    verifyEmailOtp: async (email, token) => {
      const cleanEmail = email.trim().toLowerCase();
      const cleanToken = token.trim();
      // A signup confirmation is a "signup" OTP, but a code that arrived from
      // `resend` — or from a project that mails the magic-link template — is an
      // "email" OTP, and GoTrue rejects the wrong type as if the digits were
      // wrong. Trying the second type is the difference between "verification
      // works" and "verification works sometimes".
      let result = await supabase.auth.verifyOtp({ email: cleanEmail, token: cleanToken, type: "signup" });
      if (result.error) {
        const fallback = await supabase.auth.verifyOtp({ email: cleanEmail, token: cleanToken, type: "email" });
        if (!fallback.error) result = fallback;
      }
      if (result.error) return { error: authErrorMessage(result.error.message) };
      await clearPendingVerification();
      setPendingVerificationEmail(null);
      if (result.data.session) setSession(result.data.session);
      return {};
    },
    setNewPassword: async (password) => {
      const { error } = await supabase.auth.updateUser({ password });
      if (!error) setRecovering(false);
      return { error: error ? authErrorMessage(error.message) : undefined };
    },
    signOut: async () => {
      await clearPendingVerification();
      setPendingVerificationEmail(null);
      await supabase.auth.signOut();
    },
    signOutEverywhere: async () => {
      await clearPendingVerification();
      setPendingVerificationEmail(null);
      await supabase.auth.signOut({ scope: "global" });
    },
    deleteAccount: async () => {
      const { error } = await supabase.rpc("delete_own_account");
      if (!error) await supabase.auth.signOut();
      return { error: error?.message };
    },
    completeOnboarding: async () => {
      const uid = session?.user.id;
      if (!uid) return { error: "Authentication required." };
      const { error } = await supabase
        .from("profiles")
        .update({ onboarding_completed: true })
        .eq("id", uid);
      if (!error) setProfile((prev) => (prev ? { ...prev, onboardingCompleted: true } : prev));
      return { error: error ? authErrorMessage(error.message) : undefined };
    },
    turnOffJobMatchEmails: async () => {
      const { error } = await supabase.rpc("set_my_email_prefs", { p_on: false, p_frequency: "daily" });
      if (error) console.warn("Couldn't save the job match email choice", error.message);
    },
    signInWithOAuth: async (b: SocialButton, role?: SignupRole) => {
      if (b === "apple" && Platform.OS === "ios") {
        try {
          const isAvailable = await AppleAuthentication.isAvailableAsync();
          if (isAvailable) {
            await savePendingOAuthRole(role);
            const nonce = Crypto.randomUUID();
            const hashedNonce = await Crypto.digestStringAsync(
              Crypto.CryptoDigestAlgorithm.SHA256,
              nonce,
            );
            const credential = await AppleAuthentication.signInAsync({
              nonce: hashedNonce,
              state: Crypto.randomUUID(),
              requestedScopes: [
                AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
                AppleAuthentication.AppleAuthenticationScope.EMAIL,
              ],
            });

            if (!credential.identityToken) {
              return { error: "Apple did not return an identity token. Please try again." };
            }

            const { data, error } = await supabase.auth.signInWithIdToken({
              provider: "apple",
              token: credential.identityToken,
              nonce,
            });
            if (error) return { error: authErrorMessage(error.message) };
            await applyPendingOAuthRole();
            if (data.session) setSession(data.session);

            const name = appleFullName(credential);
            if (name?.full_name || role) {
              await supabase.auth.updateUser({
                data: {
                  ...(role ? { role } : {}),
                  ...(name?.full_name ? name : {}),
                },
              });
              if (name?.full_name) {
                await supabase.from("profiles").update({ full_name: name.full_name }).eq("id", data.user.id);
              }
            }

            return {};
          }
        } catch (error) {
          if (errorCode(error) === "ERR_REQUEST_CANCELED") {
            await savePendingOAuthRole();
            return {};
          }
          await savePendingOAuthRole();
          const message = error instanceof Error ? error.message : "Apple sign-in failed. Please try again.";
          return { error: authErrorMessage(message) };
        }
      }

      const redirectTo = makeRedirectUri({ scheme: "talentsouq" });
      await savePendingOAuthRole(role);
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: oauthProviderFor(b),
        options: { redirectTo, skipBrowserRedirect: true, queryParams: role ? { role } : undefined },
      });
      if (error) {
        await savePendingOAuthRole();
        return { error: authErrorMessage(error.message) };
      }
      if (data?.url) {
        const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
        if (result.type === "success") {
          const callbackError = await createSessionFromUrl(result.url);
          if (callbackError) {
            await savePendingOAuthRole();
            return { error: authErrorMessage(callbackError) };
          }
        } else {
          await savePendingOAuthRole();
        }
      }
      return {};
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
