import { createContext, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import type { Role, SignupRole } from "@talentsouq/shared";
import { supabase } from "../lib/supabase";
import { deriveStatus } from "./deriveStatus";
import type { AuthStatus } from "../lib/routeForStatus";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { makeRedirectUri } from "expo-auth-session";
import { oauthProviderFor, type SocialButton } from "./socialSignIn";
import { authExchangeFor, authParamsFromUrl, isRecoveryLink } from "./authLinking";

type AuthValue = {
  status: AuthStatus;
  role: Role | null;
  userId: string | null;
  signUpWithEmail: (email: string, password: string, role: SignupRole) => Promise<{ error?: string }>;
  signInWithEmail: (email: string, password: string) => Promise<{ error?: string }>;
  requestPasswordReset: (email: string) => Promise<{ error?: string }>;
  resendVerification: (email: string) => Promise<{ error?: string }>;
  setNewPassword: (password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<{ error?: string }>;
  signInWithOAuth: (b: SocialButton, role?: SignupRole) => Promise<{ error?: string }>;
};

export const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [initialized, setInitialized] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [accountStatus, setAccountStatus] = useState<string | null>(null);
  const [recovering, setRecovering] = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const handledUrlRef = useRef<string | null>(null);

  const createSessionFromUrl = useCallback(async (url: string | null) => {
    if (!url || handledUrlRef.current === url) return;
    const params = authParamsFromUrl(url);
    const exchange = authExchangeFor(params);
    if (exchange.kind === "none" && !params.errorCode) return;
    handledUrlRef.current = url;

    if (params.errorCode) {
      console.warn("Auth callback failed", params.errorDescription ?? params.errorCode);
      handledUrlRef.current = null;
      return;
    }
    if (exchange.kind === "none") {
      // Access token without a refresh token (and no code) — not exchangeable.
      console.warn("Auth callback missing exchangeable tokens");
      handledUrlRef.current = null;
      return;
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
      return;
    }
    if (result.data.session) setSession(result.data.session);
    if (isRecoveryLink(params)) setRecovering(true);
  }, []);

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
      Promise.resolve().then(() => { setRole(null); setAccountStatus(null); setProfileLoaded(false); });
      return;
    }
    Promise.resolve().then(() => setProfileLoaded(false));
    supabase.from("profiles").select("role, status").eq("id", session.user.id).single()
      .then(({ data }) => { setRole((data?.role as Role) ?? null); setAccountStatus(data?.status ?? null); setProfileLoaded(true); });
  }, [session]);

  const emailConfirmed = !!session?.user?.email_confirmed_at;
  const status = deriveStatus({ initialized, session, emailConfirmed, recovering });
  const effectiveStatus =
    status === "signedIn" && !profileLoaded ? "loading"
    : status === "signedIn" && accountStatus === "suspended" ? "suspended"
    : status;

  const value: AuthValue = {
    status: effectiveStatus,
    role,
    userId: session?.user?.id ?? null,
    signUpWithEmail: async (email, password, role) => {
      const { error } = await supabase.auth.signUp({ email, password, options: { data: { role } } });
      return { error: error?.message };
    },
    signInWithEmail: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return { error: error?.message };
    },
    requestPasswordReset: async (email) => {
      const redirectTo = makeRedirectUri({ scheme: "talentsouq", path: "set-new-password" });
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
      return { error: error?.message };
    },
    resendVerification: async (email) => {
      const { error } = await supabase.auth.resend({ type: "signup", email });
      return { error: error?.message };
    },
    setNewPassword: async (password) => {
      const { error } = await supabase.auth.updateUser({ password });
      if (!error) setRecovering(false);
      return { error: error?.message };
    },
    signOut: async () => { await supabase.auth.signOut(); },
    deleteAccount: async () => {
      const { error } = await supabase.rpc("delete_own_account");
      if (!error) await supabase.auth.signOut();
      return { error: error?.message };
    },
    signInWithOAuth: async (b: SocialButton, role?: SignupRole) => {
      const redirectTo = makeRedirectUri({ scheme: "talentsouq" });
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: oauthProviderFor(b),
        options: { redirectTo, skipBrowserRedirect: true, queryParams: role ? { role } : undefined },
      });
      if (error) return { error: error.message };
      if (data?.url) {
        const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
        if (result.type === "success") await createSessionFromUrl(result.url);
      }
      return {};
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
