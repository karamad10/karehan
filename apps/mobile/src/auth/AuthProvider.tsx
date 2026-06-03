import { createContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import type { Role, SignupRole } from "@karehan/shared";
import { supabase } from "../lib/supabase";
import { deriveStatus } from "./deriveStatus";
import type { AuthStatus } from "../lib/routeForStatus";

type AuthValue = {
  status: AuthStatus;
  role: Role | null;
  signUpWithEmail: (email: string, password: string, role: SignupRole) => Promise<{ error?: string }>;
  signInWithEmail: (email: string, password: string) => Promise<{ error?: string }>;
  requestPasswordReset: (email: string) => Promise<{ error?: string }>;
  resendVerification: (email: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<{ error?: string }>;
};

export const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [initialized, setInitialized] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<Role | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setInitialized(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) {
      Promise.resolve().then(() => setRole(null));
      return;
    }
    supabase.from("profiles").select("role").eq("id", session.user.id).single()
      .then(({ data }) => setRole((data?.role as Role) ?? null));
  }, [session]);

  const emailConfirmed = !!session?.user?.email_confirmed_at;
  const status = deriveStatus({ initialized, session, emailConfirmed });

  const value: AuthValue = {
    status,
    role,
    signUpWithEmail: async (email, password, role) => {
      const { error } = await supabase.auth.signUp({ email, password, options: { data: { role } } });
      return { error: error?.message };
    },
    signInWithEmail: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return { error: error?.message };
    },
    requestPasswordReset: async (email) => {
      const { error } = await supabase.auth.resetPasswordForEmail(email);
      return { error: error?.message };
    },
    resendVerification: async (email) => {
      const { error } = await supabase.auth.resend({ type: "signup", email });
      return { error: error?.message };
    },
    signOut: async () => { await supabase.auth.signOut(); },
    deleteAccount: async () => {
      const { error } = await supabase.rpc("delete_own_account");
      if (!error) await supabase.auth.signOut();
      return { error: error?.message };
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
