import { createContext, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Platform } from "react-native";
import type { Session } from "@supabase/supabase-js";
import type { Role, SignupRole } from "@talentsouq/shared";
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

type AuthValue = {
  status: AuthStatus;
  role: Role | null;
  onboardingCompleted: boolean | null;
  userId: string | null;
  signUpWithEmail: (email: string, password: string, role: SignupRole) => Promise<{ error?: string }>;
  signInWithEmail: (email: string, password: string) => Promise<{ error?: string }>;
  requestPasswordReset: (email: string) => Promise<{ error?: string }>;
  resendVerification: (email: string) => Promise<{ error?: string }>;
  verifyEmailOtp: (email: string, token: string) => Promise<{ error?: string }>;
  setNewPassword: (password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<{ error?: string }>;
  completeOnboarding: () => Promise<{ error?: string }>;
  signInWithOAuth: (b: SocialButton, role?: SignupRole) => Promise<{ error?: string }>;
};

export const AuthContext = createContext<AuthValue | null>(null);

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
  const [role, setRole] = useState<Role | null>(null);
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean | null>(null);
  const [accountStatus, setAccountStatus] = useState<string | null>(null);
  const [recovering, setRecovering] = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const handledUrlRef = useRef<string | null>(null);
  const touchedActivityFor = useRef<string | null>(null);

  const applyPendingOAuthRole = useCallback(async () => {
    const pendingRole = await takePendingOAuthRole();
    if (!pendingRole) return;
    const { data, error } = await supabase.rpc("set_initial_social_signup_role", {
      requested_role: pendingRole,
    });
    if (error) throw error;
    setRole(data as Role);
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
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setInitialized(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => {
      setSession(s);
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

  useEffect(() => {
    if (!session) {
      Promise.resolve().then(() => {
        setRole(null);
        setOnboardingCompleted(null);
        setAccountStatus(null);
        setProfileLoaded(false);
      });
      return;
    }
    Promise.resolve().then(() => setProfileLoaded(false));
    const uid = session.user.id;
    supabase.from("profiles").select("role, status, onboarding_completed").eq("id", uid).single()
      .then(({ data }) => {
        setRole((data?.role as Role) ?? null);
        setOnboardingCompleted(data?.onboarding_completed ?? null);
        setAccountStatus(data?.status ?? null);
        setProfileLoaded(true);
      });
    // Bump last_active_at once per app session ("actively using the app") so the
    // employer directory can rank active candidates higher. Best-effort.
    if (touchedActivityFor.current !== uid) {
      touchedActivityFor.current = uid;
      void supabase.from("profiles").update({ last_active_at: new Date().toISOString() }).eq("id", uid);
    }
  }, [session]);

  const emailConfirmed = !!session?.user?.email_confirmed_at;
  const status = deriveStatus({ initialized, session, emailConfirmed, recovering });
  const effectiveStatus =
    status === "signedIn" && (!profileLoaded || !role || onboardingCompleted === null) ? "loading"
    : status === "signedIn" && accountStatus === "suspended" ? "suspended"
    : status;

  const value: AuthValue = {
    status: effectiveStatus,
    role,
    onboardingCompleted,
    userId: session?.user?.id ?? null,
    signUpWithEmail: async (email, password, role) => {
      const cleanEmail = email.trim().toLowerCase();
      // emailRedirectTo deep-links the confirmation email back into the app so
      // tapping the link confirms and signs the user in on-device.
      const emailRedirectTo = makeRedirectUri({ scheme: "talentsouq", path: "verify-email" });
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: { data: { role }, emailRedirectTo },
      });
      if (error) return { error: authErrorMessage(error.message) };
      // GoTrue hides "already registered" to prevent enumeration: it returns a
      // user with an empty identities array instead of an error.
      if (data.user && (data.user.identities?.length ?? 0) === 0) {
        return { error: EMAIL_ALREADY_REGISTERED };
      }
      return {};
    },
    signInWithEmail: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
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
      const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: token.trim(), type: "signup" });
      return { error: error ? authErrorMessage(error.message) : undefined };
    },
    setNewPassword: async (password) => {
      const { error } = await supabase.auth.updateUser({ password });
      if (!error) setRecovering(false);
      return { error: error ? authErrorMessage(error.message) : undefined };
    },
    signOut: async () => { await supabase.auth.signOut(); },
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
      if (!error) setOnboardingCompleted(true);
      return { error: error ? authErrorMessage(error.message) : undefined };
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
