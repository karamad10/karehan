import type { ContextType, ReactNode } from "react";
import { AuthContext } from "../src/auth/AuthProvider";

export type MockAuthValue = NonNullable<ContextType<typeof AuthContext>>;

export function createMockAuthValue(overrides: Partial<MockAuthValue> = {}): MockAuthValue {
  return {
    status: "signedOut",
    role: null,
    signUpWithEmail: jest.fn(async () => ({})),
    signInWithEmail: jest.fn(async () => ({})),
    requestPasswordReset: jest.fn(async () => ({})),
    resendVerification: jest.fn(async () => ({})),
    setNewPassword: jest.fn(async () => ({})),
    signOut: jest.fn(async () => undefined),
    deleteAccount: jest.fn(async () => ({})),
    signInWithOAuth: jest.fn(async () => ({})),
    ...overrides,
  };
}

export function MockAuthProvider({
  children,
  value = createMockAuthValue(),
}: {
  children: ReactNode;
  value?: MockAuthValue;
}) {
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
