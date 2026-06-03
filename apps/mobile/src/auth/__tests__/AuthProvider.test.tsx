import { render, screen, waitFor, act } from "@testing-library/react-native";
import { useEffect } from "react";
import { Button, Text } from "react-native";
import { makeRedirectUri } from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { AuthProvider } from "../AuthProvider";
import { useAuth } from "../useAuth";
import { supabase } from "../../lib/supabase";

jest.mock("../../lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
      onAuthStateChange: jest.fn(),
      signUp: jest.fn(),
      signInWithPassword: jest.fn(),
      resetPasswordForEmail: jest.fn(),
      resend: jest.fn(),
      updateUser: jest.fn(),
      signOut: jest.fn(),
      signInWithOAuth: jest.fn(),
    },
    from: jest.fn(),
    rpc: jest.fn(),
  },
}));

jest.mock("expo-auth-session", () => ({
  makeRedirectUri: jest.fn(() => "karehan://redirect"),
}));

jest.mock("expo-web-browser", () => ({
  openAuthSessionAsync: jest.fn(async () => ({})),
}));

const mockSupabase = jest.mocked(supabase);
const mockMakeRedirectUri = jest.mocked(makeRedirectUri);
const mockOpenAuthSessionAsync = jest.mocked(WebBrowser.openAuthSessionAsync);
let mockAuthCallback: ((event: string, session: unknown) => void) | undefined;

function session(emailConfirmed = true) {
  return { user: { id: "user-1", email_confirmed_at: emailConfirmed ? "now" : null } };
}

function Consumer({ onValue }: { onValue?: (value: ReturnType<typeof useAuth>) => void }) {
  const auth = useAuth();
  useEffect(() => {
    onValue?.(auth);
  }, [auth, onValue]);
  return (
    <>
      <Text testID="status">{auth.status}</Text>
      <Text testID="role">{auth.role ?? "none"}</Text>
      <Button title="signup" onPress={() => auth.signUpWithEmail("a@b.com", "password123", "job_seeker")} />
      <Button title="signin" onPress={() => auth.signInWithEmail("a@b.com", "password123")} />
      <Button title="reset" onPress={() => auth.requestPasswordReset("a@b.com")} />
      <Button title="resend" onPress={() => auth.resendVerification("a@b.com")} />
      <Button title="password" onPress={() => auth.setNewPassword("password123")} />
      <Button title="signout" onPress={() => auth.signOut()} />
      <Button title="delete" onPress={() => auth.deleteAccount()} />
      <Button title="oauth" onPress={() => auth.signInWithOAuth("google", "employer")} />
    </>
  );
}

describe("AuthProvider", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthCallback = undefined;
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null } } as never);
    mockSupabase.auth.onAuthStateChange.mockImplementation((callback) => {
      mockAuthCallback = callback as typeof mockAuthCallback;
      return { data: { subscription: { unsubscribe: jest.fn() } } } as never;
    });
    mockSupabase.auth.signUp.mockResolvedValue({ error: null } as never);
    mockSupabase.auth.signInWithPassword.mockResolvedValue({ error: null } as never);
    mockSupabase.auth.resetPasswordForEmail.mockResolvedValue({ error: null } as never);
    mockSupabase.auth.resend.mockResolvedValue({ error: null } as never);
    mockSupabase.auth.updateUser.mockResolvedValue({ error: null } as never);
    mockSupabase.auth.signOut.mockResolvedValue({ error: null } as never);
    mockSupabase.auth.signInWithOAuth.mockResolvedValue({ data: { url: "https://oauth.example" }, error: null } as never);
    mockSupabase.rpc.mockResolvedValue({ error: null } as never);
    mockSupabase.from.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: { role: "employer" } }),
    } as never);
  });

  it("initializes from the current session and loads the profile role", async () => {
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: session() } } as never);

    render(<AuthProvider><Consumer /></AuthProvider>);

    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("signedIn"));
    await waitFor(() => expect(screen.getByTestId("role")).toHaveTextContent("employer"));
    expect(mockSupabase.from).toHaveBeenCalledWith("profiles");
  });

  it("starts signed out when no session exists", async () => {
    render(<AuthProvider><Consumer /></AuthProvider>);

    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("signedOut"));
    expect(screen.getByTestId("role")).toHaveTextContent("none");
  });

  it("marks an authenticated user without confirmed email as unverified", async () => {
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: session(false) } } as never);

    render(<AuthProvider><Consumer /></AuthProvider>);

    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("unverified"));
  });

  it("enters and leaves password recovery", async () => {
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: session() } } as never);
    let latestAuth: ReturnType<typeof useAuth> | undefined;

    render(<AuthProvider><Consumer onValue={(auth) => { latestAuth = auth; }} /></AuthProvider>);
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("signedIn"));

    act(() => mockAuthCallback?.("PASSWORD_RECOVERY", session()));
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("recovering"));

    await act(async () => {
      await latestAuth?.setNewPassword("password123");
    });
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("signedIn"));
    expect(mockSupabase.auth.updateUser).toHaveBeenCalledWith({ password: "password123" });
  });

  it("wraps all Supabase auth actions and returns error messages", async () => {
    const error = { message: "Nope" };
    mockSupabase.auth.signUp.mockResolvedValueOnce({ error } as never);
    mockSupabase.auth.signInWithPassword.mockResolvedValueOnce({ error } as never);
    mockSupabase.auth.resetPasswordForEmail.mockResolvedValueOnce({ error } as never);
    mockSupabase.auth.resend.mockResolvedValueOnce({ error } as never);
    mockSupabase.auth.updateUser.mockResolvedValueOnce({ error } as never);
    let latestAuth: ReturnType<typeof useAuth> | undefined;

    render(<AuthProvider><Consumer onValue={(auth) => { latestAuth = auth; }} /></AuthProvider>);
    await waitFor(() => expect(latestAuth?.status).toBe("signedOut"));

    await expect(latestAuth?.signUpWithEmail("a@b.com", "password123", "job_seeker")).resolves.toEqual({ error: "Nope" });
    await expect(latestAuth?.signInWithEmail("a@b.com", "password123")).resolves.toEqual({ error: "Nope" });
    await expect(latestAuth?.requestPasswordReset("a@b.com")).resolves.toEqual({ error: "Nope" });
    await expect(latestAuth?.resendVerification("a@b.com")).resolves.toEqual({ error: "Nope" });
    await expect(latestAuth?.setNewPassword("password123")).resolves.toEqual({ error: "Nope" });

    expect(mockSupabase.auth.signUp).toHaveBeenCalledWith({
      email: "a@b.com",
      password: "password123",
      options: { data: { role: "job_seeker" } },
    });
    expect(mockMakeRedirectUri).toHaveBeenCalledWith({ scheme: "karehan", path: "set-new-password" });
    expect(mockSupabase.auth.resetPasswordForEmail).toHaveBeenCalledWith("a@b.com", { redirectTo: "karehan://redirect" });
    expect(mockSupabase.auth.resend).toHaveBeenCalledWith({ type: "signup", email: "a@b.com" });
  });

  it("signs out after a successful account deletion only", async () => {
    let latestAuth: ReturnType<typeof useAuth> | undefined;

    render(<AuthProvider><Consumer onValue={(auth) => { latestAuth = auth; }} /></AuthProvider>);
    await waitFor(() => expect(latestAuth?.status).toBe("signedOut"));

    await expect(latestAuth?.deleteAccount()).resolves.toEqual({});
    expect(mockSupabase.rpc).toHaveBeenCalledWith("delete_own_account");
    expect(mockSupabase.auth.signOut).toHaveBeenCalledTimes(1);

    mockSupabase.rpc.mockResolvedValueOnce({ error: { message: "Cannot delete" } } as never);
    await expect(latestAuth?.deleteAccount()).resolves.toEqual({ error: "Cannot delete" });
    expect(mockSupabase.auth.signOut).toHaveBeenCalledTimes(1);
  });

  it("starts an OAuth browser session when Supabase returns a URL", async () => {
    let latestAuth: ReturnType<typeof useAuth> | undefined;

    render(<AuthProvider><Consumer onValue={(auth) => { latestAuth = auth; }} /></AuthProvider>);
    await waitFor(() => expect(latestAuth?.status).toBe("signedOut"));

    await expect(latestAuth?.signInWithOAuth("google", "employer")).resolves.toEqual({});

    expect(mockSupabase.auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: {
        redirectTo: "karehan://redirect",
        skipBrowserRedirect: true,
        queryParams: { role: "employer" },
      },
    });
    expect(mockOpenAuthSessionAsync).toHaveBeenCalledWith("https://oauth.example", "karehan://redirect");
  });

  it("returns OAuth errors without opening the browser", async () => {
    mockSupabase.auth.signInWithOAuth.mockResolvedValueOnce({ data: null, error: { message: "OAuth failed" } } as never);
    let latestAuth: ReturnType<typeof useAuth> | undefined;

    render(<AuthProvider><Consumer onValue={(auth) => { latestAuth = auth; }} /></AuthProvider>);
    await waitFor(() => expect(latestAuth?.status).toBe("signedOut"));

    await expect(latestAuth?.signInWithOAuth("apple")).resolves.toEqual({ error: "OAuth failed" });
    expect(mockOpenAuthSessionAsync).not.toHaveBeenCalled();
  });
});
